import "server-only";
import { randomUUID } from "node:crypto";
import { redact, type DonationConfig } from "./config";
import { toMinor, validateDonationAmount } from "./money";
import {
  captureOrder,
  createOrder,
  getOrder as getPayPalOrder,
  PayPalError,
  readWebhookHeaders,
  verifyWebhookSignature,
  type PayPalCapture,
  type PayPalOrder,
} from "./paypal";
import {
  claimNotification,
  createNotification,
  ensureSchema,
  finishWebhookEvent,
  getNotificationState,
  getOrder,
  insertOrder,
  markNotificationFailed,
  markNotificationSent,
  recordWebhookEvent,
  updateOrderStatus,
  type Db,
  type OrderStatus,
  type StoredOrder,
} from "./store";
import { donationMessage, sendTelegram } from "./telegram";

export interface Deps {
  cfg: DonationConfig;
  db: Db;
  fetch: typeof fetch;
}

/** Status values the browser may see. Only "completed" may be presented as a successful donation. */
export type PublicStatus = "completed" | "pending" | "failed" | "unverified" | "not_found";

export function toPublicStatus(s: OrderStatus | "unknown"): PublicStatus {
  switch (s) {
    case "completed":
      return "completed";
    case "pending":
    case "created":
      return "pending";
    case "failed":
    case "refunded":
      return "failed";
    case "mismatch":
      return "unverified";
    default:
      return "not_found";
  }
}

const ORDER_ID = /^[A-Z0-9]{10,40}$/;
export const isOrderId = (id: string) => ORDER_ID.test(id);

function log(level: "info" | "warn" | "error", event: string, data: Record<string, unknown>, cfg?: DonationConfig) {
  const line = JSON.stringify({ scope: "donations", event, ...data });
  console[level](cfg ? redact(line, cfg) : line);
}

// ---------------------------------------------------------------------------------------------
// Create
// ---------------------------------------------------------------------------------------------

export class InputError extends Error {}

export async function createDonationOrder(deps: Deps, input: { amount: unknown; currency: unknown }): Promise<{ orderId: string }> {
  const amountMinor = validateDonationAmount(input.amount, input.currency);
  if (amountMinor === null) throw new InputError("invalid amount");
  const currency = String(input.currency);
  await ensureSchema(deps.db);
  const customId = randomUUID();
  const order = await createOrder(deps.cfg, { amountMinor, currency, customId }, deps.fetch);
  if (!order?.id || !isOrderId(order.id)) throw new Error("PayPal returned no order id");
  // The amount is recorded server-side here and later compared with what PayPal captured.
  await insertOrder(deps.db, { orderId: order.id, customId, paypalEnv: deps.cfg.paypalEnv, amountMinor, currency });
  log("info", "order_created", { orderId: order.id, amountMinor, currency });
  return { orderId: order.id };
}

// ---------------------------------------------------------------------------------------------
// Verification
// ---------------------------------------------------------------------------------------------

export interface Evaluation {
  status: OrderStatus;
  capture: PayPalCapture | null;
  reason?: string;
}

/**
 * Compares PayPal's view of an order with what this server recorded when the order was created.
 * Pure function: PayPal data is never trusted for the expected amount, currency or recipient.
 */
export function evaluateOrder(stored: StoredOrder, order: PayPalOrder, cfg: Pick<DonationConfig, "paypalMerchantId" | "paypalEnv">): Evaluation {
  const bad = (reason: string): Evaluation => ({ status: "mismatch", capture: null, reason });
  if (stored.paypal_env !== cfg.paypalEnv) return bad("environment");
  if (order?.id !== stored.order_id) return bad("order_id");
  const units = order.purchase_units ?? [];
  if (units.length !== 1) return bad("purchase_units");
  const pu = units[0];
  if (pu.payee?.merchant_id !== cfg.paypalMerchantId) return bad("payee");
  if (pu.custom_id !== stored.custom_id) return bad("custom_id");
  if (pu.amount && (pu.amount.currency_code !== stored.currency || toMinor(pu.amount.value) !== stored.amount_minor)) {
    return bad("order_amount");
  }

  const captures = pu.payments?.captures ?? [];
  if (captures.length === 0) {
    if (order.status === "VOIDED") return { status: "failed", capture: null };
    return { status: "created", capture: null };
  }
  if (captures.length > 1) return bad("multiple_captures");
  const c = captures[0];
  if (!c.id || !c.amount || c.amount.currency_code !== stored.currency || toMinor(c.amount.value) !== stored.amount_minor) {
    return bad("capture_amount");
  }
  if (stored.capture_id && stored.capture_id !== c.id) return bad("capture_id");
  switch (c.status) {
    case "COMPLETED":
      return { status: "completed", capture: c };
    case "PENDING":
      return { status: "pending", capture: c };
    case "DECLINED":
    case "FAILED":
      return { status: "failed", capture: c };
    case "REFUNDED":
    case "PARTIALLY_REFUNDED":
      return { status: "refunded", capture: c };
    default:
      return bad("capture_status");
  }
}

export type NotifyOutcome = "sent" | "failed" | "in_progress" | "abandoned" | "none";

export interface SyncResult {
  status: OrderStatus | "unknown";
  notify: NotifyOutcome;
}

/** Fetches the order from PayPal, verifies it, records the result and notifies once if completed. */
export async function syncOrder(deps: Deps, orderId: string): Promise<SyncResult> {
  await ensureSchema(deps.db);
  const stored = await getOrder(deps.db, orderId);
  if (!stored) return { status: "unknown", notify: "none" };

  const order = await getPayPalOrder(deps.cfg, orderId, deps.fetch);
  const ev = evaluateOrder(stored, order, deps.cfg);
  if (ev.status === "mismatch") log("warn", "verification_mismatch", { orderId, reason: ev.reason });
  await updateOrderStatus(deps.db, orderId, ev.status, ev.capture?.id ?? null);

  const current = await getOrder(deps.db, orderId);
  const status = current?.status ?? ev.status;
  if (status !== "completed" || ev.status !== "completed" || !ev.capture) return { status, notify: "none" };

  return { status, notify: await notifyOnce(deps, stored, ev.capture) };
}

async function notifyOnce(deps: Deps, stored: StoredOrder, capture: PayPalCapture): Promise<NotifyOutcome> {
  const { db, cfg } = deps;
  await createNotification(db, {
    captureId: capture.id,
    orderId: stored.order_id,
    amountMinor: stored.amount_minor,
    currency: stored.currency,
    capturedAt: capture.update_time ?? capture.create_time ?? null,
  });
  const claim = await claimNotification(db, capture.id);
  if (claim) {
    try {
      await sendTelegram(
        cfg,
        donationMessage({
          amountMinor: claim.amount_minor,
          currency: claim.currency,
          captureId: claim.capture_id,
          capturedAt: claim.captured_at,
          paypalEnv: cfg.paypalEnv,
        }),
        deps.fetch,
      );
      await markNotificationSent(db, capture.id);
      log("info", "notification_sent", { captureId: capture.id, attempt: claim.attempts });
      return "sent";
    } catch (e) {
      const message = redact(e instanceof Error ? e.message : String(e), cfg);
      await markNotificationFailed(db, capture.id, message);
      log("error", "notification_failed", { captureId: capture.id, attempt: claim.attempts, error: message }, cfg);
    }
  }
  const state = await getNotificationState(db, capture.id);
  if (state === "sent") return "sent";
  if (state === "abandoned") return "abandoned";
  if (state === "sending") return "in_progress";
  return "failed";
}

// ---------------------------------------------------------------------------------------------
// Capture (called by the browser after the donor approves in PayPal)
// ---------------------------------------------------------------------------------------------

export async function captureDonation(deps: Deps, orderId: string): Promise<SyncResult> {
  await ensureSchema(deps.db);
  const stored = await getOrder(deps.db, orderId);
  if (!stored) return { status: "unknown", notify: "none" };
  if (stored.status === "created" || stored.status === "pending") {
    try {
      await captureOrder(deps.cfg, orderId, deps.fetch);
    } catch (e) {
      // Already captured, declined, etc.: the authoritative order lookup below decides the status.
      if (!(e instanceof PayPalError)) throw e;
      log("warn", "capture_call_failed", { orderId, status: e.status, issue: e.issue ?? null });
      if (e.status >= 500) throw e;
    }
  }
  return syncOrder(deps, orderId);
}

// ---------------------------------------------------------------------------------------------
// Webhook
// ---------------------------------------------------------------------------------------------

export interface WebhookResult {
  httpStatus: number;
  outcome: string;
}

interface WebhookEvent {
  id?: string;
  event_type?: string;
  resource?: { id?: string; supplementary_data?: { related_ids?: { order_id?: string } } };
}

export async function handleWebhook(deps: Deps, headers: Headers, rawBody: string): Promise<WebhookResult> {
  const wh = readWebhookHeaders(headers);
  if (!wh || rawBody.length === 0 || rawBody.length > 200_000) return { httpStatus: 400, outcome: "bad_request" };

  let event: WebhookEvent;
  try {
    event = JSON.parse(rawBody) as WebhookEvent;
  } catch {
    return { httpStatus: 400, outcome: "bad_json" };
  }

  // Signature first. If PayPal's verification API is unreachable we answer 500 so PayPal retries.
  const valid = await verifyWebhookSignature(deps.cfg, wh, rawBody, deps.fetch);
  if (!valid) {
    log("warn", "webhook_invalid_signature", { eventType: event.event_type ?? null });
    return { httpStatus: 400, outcome: "invalid_signature" };
  }

  const type = event.event_type ?? "";
  const eventId = event.id ?? "";
  let orderId: string | undefined;
  if (type.startsWith("PAYMENT.CAPTURE.")) orderId = event.resource?.supplementary_data?.related_ids?.order_id;
  else if (type === "CHECKOUT.ORDER.APPROVED" || type === "CHECKOUT.ORDER.COMPLETED") orderId = event.resource?.id;
  else return { httpStatus: 200, outcome: "ignored_event_type" };

  if (!eventId || !orderId || !isOrderId(orderId)) return { httpStatus: 200, outcome: "ignored_no_order" };

  await ensureSchema(deps.db);
  const fresh = await recordWebhookEvent(deps.db, eventId, type, orderId);
  if (!fresh) return { httpStatus: 200, outcome: "duplicate_event" };

  const stored = await getOrder(deps.db, orderId);
  if (!stored) {
    // Not created by this site's checkout (e.g. a PayPal.Me payment): never notify.
    await finishWebhookEvent(deps.db, eventId, "unknown_order");
    return { httpStatus: 200, outcome: "unknown_order" };
  }

  const result = type === "CHECKOUT.ORDER.APPROVED" ? await captureDonation(deps, orderId) : await syncOrder(deps, orderId);

  if (result.notify === "failed" || result.notify === "in_progress") {
    // Leave the event unfinished so PayPal's retry delivers it again and the send is retried.
    return { httpStatus: 500, outcome: `notify_${result.notify}` };
  }
  await finishWebhookEvent(deps.db, eventId, String(result.status));
  return { httpStatus: 200, outcome: String(result.status) };
}
