import { localeInfo, localePath, locales } from "@/lib/i18n/config";
import { landingPages } from "@/lib/landing/pages";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

/** Optional plain-text summary for LLM-based tools. Not required by, and no guarantee for, any search or AI system. */
export function GET() {
  const body = `# NoRedirectQR

> Free static QR code generator. The QR code contains the user's data directly (URL, Wi-Fi, text, email, vCard). No platform redirect or short link, no expiration date imposed by the site, no watermark, no account. Codes are generated in the browser; QR content and logos are not sent to the site's server.

## What it does
- Content types: URL (optional utm_source / utm_medium / utm_campaign), Wi-Fi (WPA/WEP/open, hidden SSID, special characters escaped), plain text, email (mailto:), vCard 3.0.
- Styling: code and background colors with a low-contrast warning, square/rounded/dot styles, eye styles, centered logo (error correction H is selected automatically).
- Export: PNG at 512, 1024 or 2048 px; SVG (logo embedded as a PNG image); copy to clipboard where supported.
- Optional local history of up to 10 codes, off by default; Wi-Fi passwords are only saved with a separate opt-in.

## Limits
- A static code cannot be edited after printing and has no built-in scan statistics.
- A destination website can still redirect, change or go offline on its own.
- Logos, custom colors and long content can reduce scan reliability; codes should be test-scanned before printing.

## Pages
- [Generator and guide](${SITE_URL}/)
- [About](${SITE_URL}${localePath("en", "about")})
- [Privacy Policy](${SITE_URL}${localePath("en", "privacy")})
- [Terms of Service](${SITE_URL}${localePath("en", "terms")})

## Guides (English)
${landingPages.map((p) => `- [${p.navLabel}](${SITE_URL}/${p.slug}): ${p.description}`).join("\n")}

## Languages
${locales.map((l) => `- [${localeInfo[l].name}](${SITE_URL}${localePath(l)})`).join("\n")}
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
