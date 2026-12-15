import type { QrType } from "./payload";

const pad = (n: number) => String(n).padStart(2, "0");

/** Local date/time on the user's device as YYMMDD-HHmmss (e.g. 261215-143052). */
export function fileTimestamp(now: Date): string {
  return (
    `${pad(now.getFullYear() % 100)}${pad(now.getMonth() + 1)}${pad(now.getDate())}-` +
    `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  );
}

/**
 * Hostname of a URL payload as a safe filename part ("www.youtube.com" -> "youtube-com").
 * A leading "www." is dropped.
 * Only the hostname is used: never the path, query (UTM), fragment, username or password.
 * Internationalized names come out as their ASCII (punycode) form. Returns "" if there is none.
 */
export function hostnameSlug(payload: string): string {
  let host = "";
  try {
    host = new URL(payload).hostname;
  } catch {
    return "";
  }
  return host
    .toLowerCase()
    .replace(/^www\./, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}

/**
 * Download filename: noredirectqr-{hostname or QR type}-{YYMMDD-HHmmss}.{png|svg}.
 * URL codes use the hostname; Wi-Fi, text, email and vCard codes use the type, so encoded data
 * never appears in the filename. No random suffix: same-second duplicates are left to the browser/OS.
 */
export function downloadFileName(type: QrType, payload: string, ext: "png" | "svg", now: Date): string {
  const label = (type === "url" && hostnameSlug(payload)) || type;
  return `noredirectqr-${label}-${fileTimestamp(now)}.${ext}`;
}
