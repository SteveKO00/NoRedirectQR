import "server-only";
import type { DonationConfig } from "./config";
import { fromMinor } from "./money";

/**
 * Minimal PayPal REST client (Orders v2 + webhook signature verification).
 * Field names follow PayPal's published OpenAPI specs (checkout_orders_v2, notifications_webhooks_v1).
 */

export class PayPalError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly issue?: string,
  ) {
    super(message);
  }
}

let cachedToken: { key: string; token: string; expires: number } | null = null;

async function accessToken(cfg: DonationConfig, fetchImpl: typeof fetch): Promise<string> {
  const key = `${cfg.paypalApiBase}|${cfg.paypalClientId}`;
  if (cachedToken && cachedToken.key === key && cachedToken.expires > Date.now() + 60_000) return cachedToken.token;
  const res = await fetchImpl(`${cfg.paypalApiBase}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${cfg.paypalClientId}:${cfg.paypalClientSecret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) throw new PayPalError("PayPal authentication failed", res.status);
  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) throw new PayPalError("PayPal authentication returned no token", res.status);
  cachedToken = { key, token: data.access_token, expires: Date.now() + (data.expires_in ?? 300) * 1000 };
  return data.access_token;
}

/** Test hook: forget the cached OAuth token. */
export function resetPayPalTokenCache() {
  cachedToken = null;
}

async function call<T>(
  cfg: DonationConfig,
  fetchImpl: typeof fetch,
  path: string,
  init: { method: "GET" | "POST"; body?: string; requestId?: string },
): Promise<T> {
  const token = await accessToken(cfg, fetchImpl);
  const headers: Record<string, string> = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  if (init.requestId) headers["PayPal-Request-Id"] = init.requestId;
  if (init.method === "POST") headers.Prefer = "return=representation";
  const res = await fetchImpl(`${cfg.paypalApiBase}${path}`, { method: init.method, headers, body: init.body });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    const issue = (json as { details?: { issue?: string }[] } | null)?.details?.[0]?.issue;
    throw new PayPalError(`PayPal API ${init.method} ${path.split("?")[0]} failed`, res.status, issue);
  }
  return json as T;
}

export interface PayPalAmount {
  currency_code: string;
  value: string;
}

export interface PayPalCapture {
  id: string;
  status: "COMPLETED" | "DECLINED" | "PARTIALLY_REFUNDED" | "PENDING" | "REFUNDED" | "FAILED" | string;
  amount?: PayPalAmount;
  create_time?: string;
  update_time?: string;
}

export interface PayPalOrder {
  id: string;
  status: string;
  purchase_units?: {
    custom_id?: string;
    amount?: PayPalAmount;
    payee?: { merchant_id?: string; email_address?: string };
    payments?: { captures?: PayPalCapture[] };
  }[];
}

export function createOrder(
  cfg: DonationConfig,
  args: { amountMinor: number; currency: string; customId: string },
  fetchImpl: typeof fetch = fetch,
): Promise<PayPalOrder> {
  return call<PayPalOrder>(cfg, fetchImpl, "/v2/checkout/orders", {
    method: "POST",
    requestId: `nrq-create-${args.customId}`,
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: "donation",
          custom_id: args.customId,
          description: "Voluntary support for NoRedirectQR",
          amount: { currency_code: args.currency, value: fromMinor(args.amountMinor) },
          payee: { merchant_id: cfg.paypalMerchantId },
        },
      ],
      application_context: { brand_name: "NoRedirectQR", shipping_preference: "NO_SHIPPING", user_action: "PAY_NOW" },
    }),
  });
}

export function captureOrder(cfg: DonationConfig, orderId: string, fetchImpl: typeof fetch = fetch): Promise<PayPalOrder> {
  return call<PayPalOrder>(cfg, fetchImpl, `/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
    method: "POST",
    requestId: `nrq-capture-${orderId}`,
    body: "{}",
  });
}

export function getOrder(cfg: DonationConfig, orderId: string, fetchImpl: typeof fetch = fetch): Promise<PayPalOrder> {
  return call<PayPalOrder>(cfg, fetchImpl, `/v2/checkout/orders/${encodeURIComponent(orderId)}`, { method: "GET" });
}

export interface WebhookHeaders {
  transmissionId: string;
  transmissionTime: string;
  transmissionSig: string;
  certUrl: string;
  authAlgo: string;
}

export function readWebhookHeaders(h: Headers): WebhookHeaders | null {
  const get = (k: string) => h.get(k)?.trim() ?? "";
  const out = {
    transmissionId: get("paypal-transmission-id"),
    transmissionTime: get("paypal-transmission-time"),
    transmissionSig: get("paypal-transmission-sig"),
    certUrl: get("paypal-cert-url"),
    authAlgo: get("paypal-auth-algo"),
  };
  return Object.values(out).every(Boolean) ? out : null;
}

/**
 * Verifies a webhook delivery with PayPal's verify-webhook-signature API. The raw request body is
 * embedded unchanged so the signed bytes are exactly what PayPal checks.
 */
export async function verifyWebhookSignature(
  cfg: DonationConfig,
  headers: WebhookHeaders,
  rawBody: string,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const envelope =
    `{"auth_algo":${JSON.stringify(headers.authAlgo)},` +
    `"cert_url":${JSON.stringify(headers.certUrl)},` +
    `"transmission_id":${JSON.stringify(headers.transmissionId)},` +
    `"transmission_sig":${JSON.stringify(headers.transmissionSig)},` +
    `"transmission_time":${JSON.stringify(headers.transmissionTime)},` +
    `"webhook_id":${JSON.stringify(cfg.paypalWebhookId)},` +
    `"webhook_event":${rawBody}}`;
  const res = await call<{ verification_status?: string }>(cfg, fetchImpl, "/v1/notifications/verify-webhook-signature", {
    method: "POST",
    body: envelope,
  });
  return res?.verification_status === "SUCCESS";
}
