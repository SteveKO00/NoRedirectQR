import "server-only";

/**
 * Server-side donation configuration. Everything here comes from environment variables that are
 * only available on the server. Secrets (PayPal client secret, Telegram bot token, database URL)
 * must never be exposed to the browser or logged.
 *
 * Verified checkout stays disabled unless DONATIONS_ENABLED is "true" AND every required value is
 * present and well-formed.
 */

export type PayPalEnv = "sandbox" | "live";

export interface DonationConfig {
  paypalEnv: PayPalEnv;
  paypalApiBase: string;
  paypalClientId: string;
  paypalClientSecret: string;
  paypalWebhookId: string;
  /** PayPal merchant (payer) ID of the account that must receive donations. */
  paypalMerchantId: string;
  databaseUrl: string;
  telegramBotToken: string;
  telegramChatId: string;
}

export type ConfigResult = { enabled: true; config: DonationConfig } | { enabled: false; missing: string[] };

type Env = Record<string, string | undefined>;

const clean = (v: string | undefined) => (v ?? "").trim();

export function readDonationConfig(env: Env = process.env): ConfigResult {
  const missing: string[] = [];
  const need = (key: string, valid: (v: string) => boolean = (v) => v.length > 0) => {
    const v = clean(env[key]);
    if (!valid(v)) missing.push(key);
    return v;
  };

  if (clean(env.DONATIONS_ENABLED) !== "true") missing.push("DONATIONS_ENABLED");
  const paypalEnv = need("PAYPAL_ENV", (v) => v === "sandbox" || v === "live") as PayPalEnv;
  const paypalClientId = need("NEXT_PUBLIC_PAYPAL_CLIENT_ID", (v) => /^[A-Za-z0-9_-]{20,200}$/.test(v));
  const paypalClientSecret = need("PAYPAL_CLIENT_SECRET");
  const paypalWebhookId = need("PAYPAL_WEBHOOK_ID", (v) => /^[A-Za-z0-9-]{5,64}$/.test(v));
  const paypalMerchantId = need("PAYPAL_MERCHANT_ID", (v) => /^[A-Z0-9]{8,20}$/.test(v));
  const databaseUrl = need("DATABASE_URL", (v) => /^postgres(ql)?:\/\//.test(v));
  const telegramBotToken = need("TELEGRAM_BOT_TOKEN", (v) => /^\d{5,15}:[A-Za-z0-9_-]{30,60}$/.test(v));
  const telegramChatId = need("TELEGRAM_CHAT_ID", (v) => /^-?\d{1,20}$/.test(v));

  if (missing.length) return { enabled: false, missing };
  return {
    enabled: true,
    config: {
      paypalEnv,
      paypalApiBase: paypalEnv === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com",
      paypalClientId,
      paypalClientSecret,
      paypalWebhookId,
      paypalMerchantId,
      databaseUrl,
      telegramBotToken,
      telegramChatId,
    },
  };
}

/** Removes secret values from a message before it is logged or stored. */
export function redact(message: string, config: Partial<DonationConfig>): string {
  let out = message;
  for (const secret of [config.paypalClientSecret, config.telegramBotToken, config.databaseUrl]) {
    if (secret) out = out.split(secret).join("[redacted]");
  }
  return out.replace(/bot\d{5,15}:[A-Za-z0-9_-]+/g, "bot[redacted]").slice(0, 500);
}
