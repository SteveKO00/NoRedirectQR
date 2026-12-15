import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readDonationConfig, redact, type DonationConfig } from "@/lib/donations/config";
import { fromMinor, toMinor, validateDonationAmount } from "@/lib/donations/money";
import { resetPayPalTokenCache } from "@/lib/donations/paypal";
import {
  captureDonation,
  createDonationOrder,
  handleWebhook,
  InputError,
  syncOrder,
  toPublicStatus,
  type Deps,
} from "@/lib/donations/process";
import { MAX_NOTIFY_ATTEMPTS, resetSchemaCache, type Db } from "@/lib/donations/store";

// ---------------------------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------------------------

const TOKEN = "123456789:AAFakeTelegramTokenForTestsOnly_abcdefghij";
const SECRET = "fake-paypal-client-secret-for-tests";

const cfg: DonationConfig = {
  paypalEnv: "sandbox",
  paypalApiBase: "https://api-m.sandbox.paypal.com",
  paypalClientId: "AFakeClientIdForTests1234567890",
  paypalClientSecret: SECRET,
  paypalWebhookId: "WH-TEST-12345",
  paypalMerchantId: "MERCHANT12345",
  databaseUrl: "postgres://fake",
  telegramBotToken: TOKEN,
  telegramChatId: "424242",
};

type CaptureStatus = "COMPLETED" | "PENDING" | "DECLINED" | "FAILED" | "REFUNDED";

interface FakeOrder {
  id: string;
  status: string;
  purchase_units: {
    custom_id: string;
    amount: { currency_code: string; value: string };
    payee: { merchant_id: string };
    payments?: { captures: { id: string; status: string; amount: { currency_code: string; value: string }; update_time: string }[] };
  }[];
}

class FakePayPal {
  orders = new Map<string, FakeOrder>();
  seq = 0;
  /** What the next capture call produces. */
  nextCapture: CaptureStatus = "COMPLETED";
  /** Optional tampering of the captured amount/currency (simulates a mismatch). */
  captureAmountOverride: { currency_code: string; value: string } | null = null;
  telegramMessages: string[] = [];
  telegramFailures = 0;
  telegramCalls = 0;

  approve(orderId: string) {
    this.orders.get(orderId)!.status = "APPROVED";
  }

  setCaptureStatus(orderId: string, status: CaptureStatus) {
    this.orders.get(orderId)!.purchase_units[0].payments!.captures[0].status = status;
  }

  fetch: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    const body = init?.body ? String(init.body) : "";
    const ok = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });

    if (url.hostname === "api.telegram.org") {
      this.telegramCalls++;
      if (this.telegramFailures > 0) {
        this.telegramFailures--;
        return ok({ ok: false, description: "Too Many Requests" }, 429);
      }
      const payload = JSON.parse(body) as { chat_id: string; text: string };
      expect(payload.chat_id).toBe(cfg.telegramChatId);
      this.telegramMessages.push(payload.text);
      return ok({ ok: true });
    }

    expect(url.origin).toBe(cfg.paypalApiBase);
    if (url.pathname === "/v1/oauth2/token") return ok({ access_token: "A21-fake", expires_in: 3600 });

    if (url.pathname === "/v1/notifications/verify-webhook-signature") {
      const req = JSON.parse(body) as { transmission_sig: string; webhook_id: string; webhook_event: unknown };
      const valid = req.transmission_sig === "valid-sig" && req.webhook_id === cfg.paypalWebhookId && !!req.webhook_event;
      return ok({ verification_status: valid ? "SUCCESS" : "FAILURE" });
    }

    if (url.pathname === "/v2/checkout/orders" && method === "POST") {
      const req = JSON.parse(body);
      const id = `ORDER${String(++this.seq).padStart(12, "0")}`;
      const pu = req.purchase_units[0];
      this.orders.set(id, {
        id,
        status: "CREATED",
        purchase_units: [{ custom_id: pu.custom_id, amount: pu.amount, payee: { merchant_id: pu.payee.merchant_id } }],
      });
      return ok({ id, status: "CREATED" }, 201);
    }

    const m = /^\/v2\/checkout\/orders\/([A-Z0-9]+)(\/capture)?$/.exec(url.pathname);
    if (m) {
      const order = this.orders.get(m[1]);
      if (!order) return ok({ name: "RESOURCE_NOT_FOUND" }, 404);
      if (m[2]) {
        if (order.purchase_units[0].payments) return ok({ details: [{ issue: "ORDER_ALREADY_CAPTURED" }] }, 422);
        if (order.status !== "APPROVED") return ok({ details: [{ issue: "ORDER_NOT_APPROVED" }] }, 422);
        const pu = order.purchase_units[0];
        pu.payments = {
          captures: [
            {
              id: `CAP${m[1]}`,
              status: this.nextCapture,
              amount: this.captureAmountOverride ?? pu.amount,
              update_time: "2026-12-15T10:00:00Z",
            },
          ],
        };
        order.status = this.nextCapture === "COMPLETED" ? "COMPLETED" : "APPROVED";
        return ok(order, 201);
      }
      return ok(order);
    }
    return ok({ error: "unexpected" }, 500);
  };
}

function pgliteDb(pg: PGlite): Db {
  return {
    async query<T>(text: string, params: unknown[] = []) {
      return (await pg.query<T>(text, params)).rows;
    },
  };
}

const validHeaders = (sig = "valid-sig") =>
  new Headers({
    "paypal-transmission-id": "tx-1",
    "paypal-transmission-time": "2026-12-15T10:00:00Z",
    "paypal-transmission-sig": sig,
    "paypal-cert-url": "https://api.sandbox.paypal.com/v1/notifications/certs/CERT-1",
    "paypal-auth-algo": "SHA256withRSA",
  });

let eventSeq = 0;
function captureEvent(orderId: string, type = "PAYMENT.CAPTURE.COMPLETED", id = `WH-EVT-${++eventSeq}`) {
  return JSON.stringify({
    id,
    event_type: type,
    resource: { id: `CAP${orderId}`, supplementary_data: { related_ids: { order_id: orderId } } },
  });
}

let pg: PGlite;
let pp: FakePayPal;
let deps: Deps;
let logs: string[];

beforeEach(async () => {
  pg = new PGlite();
  resetSchemaCache();
  resetPayPalTokenCache();
  pp = new FakePayPal();
  deps = { cfg, db: pgliteDb(pg), fetch: pp.fetch };
  logs = [];
  for (const level of ["info", "warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      logs.push(args.map(String).join(" "));
    });
  }
});

afterEach(async () => {
  vi.restoreAllMocks();
  await pg.close();
});

async function newApprovedOrder(amount = "5.00") {
  const { orderId } = await createDonationOrder(deps, { amount, currency: "USD" });
  pp.approve(orderId);
  return orderId;
}

// ---------------------------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------------------------

describe("money", () => {
  it("parses decimal strings into integer cents without floating point", () => {
    expect(toMinor("5")).toBe(500);
    expect(toMinor("5.5")).toBe(550);
    expect(toMinor("0.10")).toBe(10);
    expect(toMinor("19.99")).toBe(1999);
    expect(toMinor("1.999")).toBeNull();
    expect(toMinor("-5")).toBeNull();
    expect(toMinor("1e3")).toBeNull();
    expect(fromMinor(1999)).toBe("19.99");
    expect(fromMinor(500)).toBe("5.00");
  });

  it("validates donor amounts and currency", () => {
    expect(validateDonationAmount("10", "USD")).toBe(1000);
    expect(validateDonationAmount("0.50", "USD")).toBeNull();
    expect(validateDonationAmount("100000", "USD")).toBeNull();
    expect(validateDonationAmount("10", "EUR")).toBeNull();
    expect(validateDonationAmount(undefined, "USD")).toBeNull();
  });
});

describe("config", () => {
  it("stays disabled unless every value is present and DONATIONS_ENABLED is true", () => {
    expect(readDonationConfig({}).enabled).toBe(false);
    const env = {
      DONATIONS_ENABLED: "true",
      PAYPAL_ENV: "sandbox",
      NEXT_PUBLIC_PAYPAL_CLIENT_ID: cfg.paypalClientId,
      PAYPAL_CLIENT_SECRET: SECRET,
      PAYPAL_WEBHOOK_ID: cfg.paypalWebhookId,
      PAYPAL_MERCHANT_ID: cfg.paypalMerchantId,
      DATABASE_URL: "postgresql://user:pass@host/db",
      TELEGRAM_BOT_TOKEN: TOKEN,
      TELEGRAM_CHAT_ID: "-100123",
    };
    expect(readDonationConfig(env).enabled).toBe(true);
    const off = readDonationConfig({ ...env, DONATIONS_ENABLED: "false" });
    expect(off.enabled).toBe(false);
    const noTelegram = readDonationConfig({ ...env, TELEGRAM_CHAT_ID: "" });
    expect(noTelegram.enabled === false && noTelegram.missing).toEqual(["TELEGRAM_CHAT_ID"]);
  });

  it("redacts secrets", () => {
    const text = redact(`https://api.telegram.org/bot${TOKEN}/sendMessage failed ${SECRET}`, cfg);
    expect(text).not.toContain(TOKEN);
    expect(text).not.toContain(SECRET);
  });
});

describe("order creation", () => {
  it("records the server-validated amount and sets the expected payee", async () => {
    const { orderId } = await createDonationOrder(deps, { amount: "12.50", currency: "USD" });
    const [row] = (await pg.query<{ amount_minor: number; currency: string; status: string }>(
      "SELECT amount_minor, currency, status FROM donation_orders WHERE order_id = $1",
      [orderId],
    )).rows;
    expect(row).toEqual({ amount_minor: 1250, currency: "USD", status: "created" });
    expect(pp.orders.get(orderId)!.purchase_units[0].payee.merchant_id).toBe(cfg.paypalMerchantId);
  });

  it("rejects invalid amounts before calling PayPal", async () => {
    await expect(createDonationOrder(deps, { amount: "0.01", currency: "USD" })).rejects.toBeInstanceOf(InputError);
    await expect(createDonationOrder(deps, { amount: "5", currency: "JPY" })).rejects.toBeInstanceOf(InputError);
    expect(pp.orders.size).toBe(0);
  });
});

describe("capture and verification", () => {
  it("completed, matching capture → completed and exactly one Telegram message", async () => {
    const orderId = await newApprovedOrder("5.00");
    const r = await captureDonation(deps, orderId);
    expect(r.status).toBe("completed");
    expect(r.notify).toBe("sent");
    expect(toPublicStatus(r.status)).toBe("completed");
    expect(pp.telegramMessages).toHaveLength(1);
    const msg = pp.telegramMessages[0];
    expect(msg).toContain("5.00 USD");
    expect(msg).toContain(`CAP${orderId}`);
    expect(msg).toContain("SANDBOX");
    expect(msg).not.toMatch(/@|email/i);
  });

  it("pending capture → pending, no message; later completion notifies once", async () => {
    pp.nextCapture = "PENDING";
    const orderId = await newApprovedOrder();
    const r = await captureDonation(deps, orderId);
    expect(toPublicStatus(r.status)).toBe("pending");
    expect(pp.telegramMessages).toHaveLength(0);

    pp.setCaptureStatus(orderId, "COMPLETED");
    const w = await handleWebhook(deps, validHeaders(), captureEvent(orderId));
    expect(w).toEqual({ httpStatus: 200, outcome: "completed" });
    expect(pp.telegramMessages).toHaveLength(1);
  });

  it("declined and failed captures → failed, no message", async () => {
    for (const status of ["DECLINED", "FAILED"] as const) {
      pp.nextCapture = status;
      const orderId = await newApprovedOrder();
      const r = await captureDonation(deps, orderId);
      expect(toPublicStatus(r.status)).toBe("failed");
    }
    expect(pp.telegramMessages).toHaveLength(0);
  });

  it("cancelled / not approved order → never completed, no message", async () => {
    const { orderId } = await createDonationOrder(deps, { amount: "5", currency: "USD" });
    const r = await captureDonation(deps, orderId); // donor closed the PayPal window
    expect(toPublicStatus(r.status)).toBe("pending");
    pp.orders.get(orderId)!.status = "VOIDED";
    const r2 = await syncOrder(deps, orderId);
    expect(toPublicStatus(r2.status)).toBe("failed");
    expect(pp.telegramMessages).toHaveLength(0);
  });

  it("refund after completion is not reported as a new success", async () => {
    const orderId = await newApprovedOrder();
    await captureDonation(deps, orderId);
    pp.setCaptureStatus(orderId, "REFUNDED");
    const r = await syncOrder(deps, orderId);
    expect(toPublicStatus(r.status)).toBe("failed");
    expect(pp.telegramMessages).toHaveLength(1);
  });

  it("wrong captured amount → unverified, no message", async () => {
    pp.captureAmountOverride = { currency_code: "USD", value: "0.01" };
    const orderId = await newApprovedOrder("5.00");
    const r = await captureDonation(deps, orderId);
    expect(toPublicStatus(r.status)).toBe("unverified");
    expect(pp.telegramMessages).toHaveLength(0);
  });

  it("wrong currency → unverified, no message", async () => {
    pp.captureAmountOverride = { currency_code: "EUR", value: "5.00" };
    const orderId = await newApprovedOrder("5.00");
    expect(toPublicStatus((await captureDonation(deps, orderId)).status)).toBe("unverified");
    expect(pp.telegramMessages).toHaveLength(0);
  });

  it("wrong recipient (payee) → unverified, no message", async () => {
    const orderId = await newApprovedOrder();
    pp.orders.get(orderId)!.purchase_units[0].payee.merchant_id = "SOMEONEELSE01";
    expect(toPublicStatus((await captureDonation(deps, orderId)).status)).toBe("unverified");
    expect(pp.telegramMessages).toHaveLength(0);
  });

  it("wrong transaction (custom_id does not match our record) → unverified", async () => {
    const orderId = await newApprovedOrder();
    pp.orders.get(orderId)!.purchase_units[0].custom_id = "not-ours";
    expect(toPublicStatus((await captureDonation(deps, orderId)).status)).toBe("unverified");
    expect(pp.telegramMessages).toHaveLength(0);
  });

  it("unknown order IDs are not processed", async () => {
    expect(toPublicStatus((await captureDonation(deps, "UNKNOWN0000000000")).status)).toBe("not_found");
    expect(pp.telegramMessages).toHaveLength(0);
  });
});

describe("webhooks", () => {
  it("invalid signature → 400 and nothing recorded", async () => {
    const orderId = await newApprovedOrder();
    pp.nextCapture = "COMPLETED";
    // Capture directly at PayPal without our capture route, so only the webhook could notify.
    await pp.fetch(`${cfg.paypalApiBase}/v2/checkout/orders/${orderId}/capture`, { method: "POST" });
    const w = await handleWebhook(deps, validHeaders("forged"), captureEvent(orderId));
    expect(w.httpStatus).toBe(400);
    expect(pp.telegramMessages).toHaveLength(0);
    const events = await pg.query("SELECT * FROM paypal_webhook_events");
    expect(events.rows).toHaveLength(0);
  });

  it("missing signature headers → 400", async () => {
    const w = await handleWebhook(deps, new Headers(), captureEvent("ORDER000000000001"));
    expect(w.httpStatus).toBe(400);
  });

  it("unexpected event types are acknowledged and ignored", async () => {
    const body = JSON.stringify({ id: "WH-X", event_type: "BILLING.SUBSCRIPTION.CREATED", resource: {} });
    expect(await handleWebhook(deps, validHeaders(), body)).toEqual({ httpStatus: 200, outcome: "ignored_event_type" });
  });

  it("webhook for an order this site did not create (e.g. PayPal.Me) never notifies", async () => {
    const w = await handleWebhook(deps, validHeaders(), captureEvent("FOREIGN000000000001"));
    expect(w).toEqual({ httpStatus: 200, outcome: "unknown_order" });
    expect(pp.telegramMessages).toHaveLength(0);
  });

  it("webhook alone can complete the flow when the browser never called capture", async () => {
    const orderId = await newApprovedOrder();
    const approved = JSON.stringify({ id: "WH-APPROVED-1", event_type: "CHECKOUT.ORDER.APPROVED", resource: { id: orderId } });
    expect(await handleWebhook(deps, validHeaders(), approved)).toEqual({ httpStatus: 200, outcome: "completed" });
    expect(pp.telegramMessages).toHaveLength(1);
  });

  it("duplicate deliveries and capture route + webhook send one message", async () => {
    const orderId = await newApprovedOrder();
    await captureDonation(deps, orderId);
    const body = captureEvent(orderId);
    await handleWebhook(deps, validHeaders(), body);
    await handleWebhook(deps, validHeaders(), body); // same event ID retried
    await handleWebhook(deps, validHeaders(), captureEvent(orderId)); // different event ID, same capture
    expect(pp.telegramMessages).toHaveLength(1);
  });

  it("concurrent processing of the same capture sends one message", async () => {
    const orderId = await newApprovedOrder();
    await pp.fetch(`${cfg.paypalApiBase}/v2/checkout/orders/${orderId}/capture`, { method: "POST" });
    const results = await Promise.all([
      syncOrder(deps, orderId),
      syncOrder(deps, orderId),
      handleWebhook(deps, validHeaders(), captureEvent(orderId)),
      handleWebhook(deps, validHeaders(), captureEvent(orderId)),
      captureDonation(deps, orderId),
    ]);
    expect(results).toHaveLength(5);
    expect(pp.telegramMessages).toHaveLength(1);
  });

  it("Telegram failure → webhook 500 (PayPal retries) → retry sends once", async () => {
    const orderId = await newApprovedOrder();
    pp.telegramFailures = 1;
    const first = await captureDonation(deps, orderId);
    expect(first.status).toBe("completed"); // the donation itself is verified
    expect(first.notify).toBe("failed");
    expect(pp.telegramMessages).toHaveLength(0);

    pp.telegramFailures = 1;
    const body = captureEvent(orderId);
    expect((await handleWebhook(deps, validHeaders(), body)).httpStatus).toBe(500);
    const retry = await handleWebhook(deps, validHeaders(), body); // PayPal redelivers the same event
    expect(retry).toEqual({ httpStatus: 200, outcome: "completed" });
    expect(pp.telegramMessages).toHaveLength(1);
    const [n] = (await pg.query<{ state: string; attempts: number; last_error: string }>("SELECT state, attempts, last_error FROM donation_notifications")).rows;
    expect(n.state).toBe("sent");
    expect(n.attempts).toBe(3);
  });

  it("gives up after the maximum number of attempts and stops asking PayPal to retry", async () => {
    const orderId = await newApprovedOrder();
    pp.telegramFailures = 1000;
    await captureDonation(deps, orderId);
    let last = { httpStatus: 0, outcome: "" };
    for (let i = 0; i < MAX_NOTIFY_ATTEMPTS + 2; i++) last = await handleWebhook(deps, validHeaders(), captureEvent(orderId));
    expect(last.httpStatus).toBe(200);
    expect(pp.telegramCalls).toBe(MAX_NOTIFY_ATTEMPTS);
    const [n] = (await pg.query<{ state: string }>("SELECT state FROM donation_notifications")).rows;
    expect(n.state).toBe("abandoned");
  });

  it("never logs secrets", async () => {
    const orderId = await newApprovedOrder();
    pp.telegramFailures = 1;
    await captureDonation(deps, orderId);
    const all = logs.join("\n");
    expect(all).not.toContain(TOKEN);
    expect(all).not.toContain(SECRET);
    const [n] = (await pg.query<{ last_error: string }>("SELECT last_error FROM donation_notifications")).rows;
    expect(n.last_error).not.toContain(TOKEN);
  });
});
