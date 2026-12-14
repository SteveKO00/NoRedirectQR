/**
 * Site-wide settings read from environment variables at build time.
 * Values that are missing or malformed are ignored instead of guessed.
 */

function clean(value: string | undefined): string {
  return (value ?? "").trim();
}

export const SITE_NAME = "NoRedirectQR";

export const SITE_URL = (clean(process.env.NEXT_PUBLIC_SITE_URL) || "https://noredirectqr.com").replace(/\/+$/, "");

/** Date the public content and legal pages were last revised (ISO). Update when you edit them. */
export const CONTENT_LAST_UPDATED = "2026-12-14";

const adClient = clean(process.env.NEXT_PUBLIC_ADSENSE_CLIENT);
const slotTool = clean(process.env.NEXT_PUBLIC_ADSENSE_SLOT_TOOL);
const slotContent = clean(process.env.NEXT_PUBLIC_ADSENSE_SLOT_CONTENT);

export const adsense = {
  /** Publisher ID in the form ca-pub-XXXXXXXXXXXXXXXX, or "" when not configured. */
  client: /^ca-pub-\d{10,20}$/.test(adClient) ? adClient : "",
  slotTool: /^\d{6,20}$/.test(slotTool) ? slotTool : "",
  slotContent: /^\d{6,20}$/.test(slotContent) ? slotContent : "",
};

const email = clean(process.env.NEXT_PUBLIC_CONTACT_EMAIL);

export const owner = {
  /** Person or company operating the site, shown in legal pages when set. */
  name: clean(process.env.NEXT_PUBLIC_OPERATOR_NAME),
  contactEmail: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "",
};
