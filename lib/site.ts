/**
 * Site-wide settings read from environment variables at build time.
 * Values that are missing or malformed are ignored instead of guessed.
 */

function clean(value: string | undefined): string {
  return (value ?? "").trim();
}

export const SITE_NAME = "NoRedirectQR";

export const SITE_URL = (
  clean(process.env.NEXT_PUBLIC_SITE_URL) || "https://noredirectqr.com"
).replace(/\/+$/, "");

/** Date the public content and legal pages were last revised (ISO). Update when you edit them. */
export const CONTENT_LAST_UPDATED = "2026-12-15";

const adClient = clean(process.env.NEXT_PUBLIC_ADSENSE_CLIENT);
const slotTool = clean(process.env.NEXT_PUBLIC_ADSENSE_SLOT_TOOL);
const slotContent = clean(process.env.NEXT_PUBLIC_ADSENSE_SLOT_CONTENT);

export const adsense = {
  /** Publisher ID in the form ca-pub-XXXXXXXXXXXXXXXX, or "" when not configured. */
  client: /^ca-pub-\d{10,20}$/.test(adClient) ? adClient : "",
  slotTool: /^\d{6,20}$/.test(slotTool) ? slotTool : "",
  slotContent: /^\d{6,20}$/.test(slotContent) ? slotContent : "",
};

/** Public contact address provided by the site owner. NEXT_PUBLIC_CONTACT_EMAIL overrides it. */
export const DEFAULT_CONTACT_EMAIL = "noredirectqr@gmail.com";

const email =
  clean(process.env.NEXT_PUBLIC_CONTACT_EMAIL) || DEFAULT_CONTACT_EMAIL;

/** Public name and channel provided by the site owner. NEXT_PUBLIC_OPERATOR_NAME overrides the name. */
export const DEFAULT_OPERATOR_NAME = "Mr.KO";
export const OWNER_YOUTUBE_URL = "https://www.youtube.com/mrkoyt";

export const owner = {
  /** Person or company operating the site, shown on the About page and in legal pages. */
  name: clean(process.env.NEXT_PUBLIC_OPERATOR_NAME) || DEFAULT_OPERATOR_NAME,
  youtube: OWNER_YOUTUBE_URL,
  contactEmail: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "",
};

const paypalClientId = clean(process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID);
/** PayPal.Me handle provided by the site owner (@mrkopaypal). NEXT_PUBLIC_PAYPAL_ME_HANDLE overrides it. */
export const DEFAULT_PAYPAL_ME_HANDLE = "mrkopaypal";
const paypalMeEnv = clean(process.env.NEXT_PUBLIC_PAYPAL_ME_HANDLE);
// "off" hides the link; empty uses the owner's default handle.
const paypalMe =
  paypalMeEnv === "off"
    ? ""
    : (paypalMeEnv || DEFAULT_PAYPAL_ME_HANDLE).replace(/^@/, "");

/**
 * How the donation section is shown (decided at build time, public values only):
 * - "checkout": PayPal Smart Buttons with server-side order creation, capture and verification.
 *   Requires NEXT_PUBLIC_DONATIONS_CHECKOUT=true and NEXT_PUBLIC_PAYPAL_CLIENT_ID; the server
 *   additionally refuses to work until its own configuration is complete (lib/donations/config.ts).
 * - "link": a plain PayPal.Me link (no verification, no notification, no thank-you message).
 * - "off": the section is not rendered.
 */
export const donations = {
  mode:
    clean(process.env.NEXT_PUBLIC_DONATIONS_CHECKOUT) === "true" &&
    /^[A-Za-z0-9_-]{20,200}$/.test(paypalClientId)
      ? ("checkout" as const)
      : /^[A-Za-z0-9]{1,20}$/.test(paypalMe)
        ? ("link" as const)
        : ("off" as const),
  paypalClientId,
  paypalMeHandle: /^[A-Za-z0-9]{1,20}$/.test(paypalMe) ? paypalMe : "",
};
