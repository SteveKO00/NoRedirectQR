/**
 * Money helpers for donations. Amounts are handled as integer minor units (cents) to avoid
 * floating-point errors; PayPal sends and expects decimal strings such as "5.00".
 */

export const DONATION_CURRENCY = "USD";
/** Preset amounts shown in the UI, in minor units. */
export const DONATION_PRESETS_MINOR = [300, 500, 1000, 2500];
export const DONATION_MIN_MINOR = 100; // 1.00
export const DONATION_MAX_MINOR = 100000; // 1,000.00

const DECIMAL = /^(\d{1,7})(?:\.(\d{1,2}))?$/;

/** Parses a decimal string ("5", "5.5", "5.50") into minor units. Returns null for anything else. */
export function toMinor(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const m = DECIMAL.exec(value.trim());
  if (!m) return null;
  const units = Number(m[1]);
  const cents = Number((m[2] ?? "").padEnd(2, "0"));
  const minor = units * 100 + cents;
  return Number.isSafeInteger(minor) ? minor : null;
}

/** Formats minor units as PayPal's decimal string ("5.00"). */
export function fromMinor(minor: number): string {
  if (!Number.isSafeInteger(minor) || minor < 0) throw new RangeError("invalid amount");
  return `${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, "0")}`;
}

/** Validates a donor-chosen amount and currency. Returns the amount in minor units or null. */
export function validateDonationAmount(amount: unknown, currency: unknown): number | null {
  if (currency !== DONATION_CURRENCY) return null;
  const minor = toMinor(typeof amount === "number" ? String(amount) : amount);
  if (minor === null || minor < DONATION_MIN_MINOR || minor > DONATION_MAX_MINOR) return null;
  return minor;
}
