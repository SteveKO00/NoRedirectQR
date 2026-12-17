import "server-only";
import { redact, type DonationConfig } from "./config";
import { fromMinor } from "./money";

/** Builds the notification text. Contains only verified amount, currency, capture ID and time. */
export function donationMessage(n: { amountMinor: number; currency: string; captureId: string; capturedAt: string | null; paypalEnv: string }) {
  const lines = [
    n.paypalEnv === "live" ? "✅ NoRedirectQR — verified donation" : "🧪 NoRedirectQR — verified donation (SANDBOX TEST)",
    `Amount: ${fromMinor(n.amountMinor)} ${n.currency}`,
    `Capture ID: ${n.captureId}`,
    `Time: ${n.capturedAt ?? new Date().toISOString()}`,
  ];
  return lines.join("\n");
}

/**
 * Sends a message to the configured chat. Throws on any failure; the thrown message never contains
 * the bot token.
 */
export async function sendTelegram(cfg: DonationConfig, text: string, fetchImpl: typeof fetch = fetch): Promise<void> {
  let res: Response;
  try {
    res = await fetchImpl(`https://api.telegram.org/bot${cfg.telegramBotToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: cfg.telegramChatId, text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (e) {
    throw new Error(redact(`Telegram request failed: ${e instanceof Error ? e.message : String(e)}`, cfg));
  }
  if (!res.ok) {
    let description = "";
    try {
      description = ((await res.json()) as { description?: string }).description ?? "";
    } catch {
      /* ignore */
    }
    throw new Error(redact(`Telegram API error ${res.status} ${description}`.trim(), cfg));
  }
}
