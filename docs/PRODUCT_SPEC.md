# Product spec

Status legend: **Implemented** = in code; **Tested** = covered by an automated check (named); **Configured** =
requires owner accounts/env vars; **Planned** = not built.

## Promise

A free, static QR code generator. The QR code contains the user's data directly: no NoRedirectQR short link or
redirect, no expiration set by us, no watermark, no sign-up. A destination website can still redirect or go offline
on its own; the UI says so.

## Generator (Implemented, Tested: `npm test`, `npm run test:e2e`)

- Types: URL (optional UTM tags, keep/replace existing UTM), Wi-Fi, text, email (`mailto:`), vCard 3.0.
- Styling: colors with contrast warnings, dot/eye styles, centered logo (forces error correction H).
- Export: PNG 512/1024/2048, SVG (logo embedded as PNG data URI), copy image.
- Download filenames (all download buttons): `noredirectqr-{hostname}-{YYMMDD-HHmmss}.{png|svg}` for URL codes
  (hostname only, e.g. `youtube.com` → `youtube-com`; never path, query/UTM, fragment or credentials) and
  `noredirectqr-{type}-{YYMMDD-HHmmss}.{ext}` for Wi-Fi, text, email and vCard. Local time of the click; no random
  suffix (same-second duplicates are handled by the browser/OS). Tested: `tests/filename.test.ts`, e2e §14.
- One user action = one download: extra clicks of a double/triple click are ignored (`event.detail > 1`) and a
  ref blocks re-entry while an export runs. Keyboard activation is unaffected.
- Optional details sit behind small circled "i" buttons next to the relevant label or action (URL mode, SSID
  escaping, email, logo placement, error correction, SVG, history details). They are real buttons
  (`aria-expanded`, Enter/Space, Escape closes, tap/click; never hover-only). Always visible: accepted logo formats
  and 5 MB limit, "processed in your browser, never uploaded", the Wi-Fi password warning, the shared-device history
  warning, and the scan-test reminder.
- A small secondary **"Download PNG (N px)" button below the input area**. It appears only when the content is valid
  and is enabled only when the preview was rendered from the current input and style, so it never exports an older
  QR. It reuses the main PNG export and the selected size. The main export buttons remain.
- Optional local history (off by default, max 10, Wi-Fi passwords only with a separate opt-in).
- QR content and logos never leave the browser (e2e test fails on leaks in network requests).

## Home page layout (Implemented, Tested: `test:routes`, `test:e2e`)

- Hero: H1 and CTA unchanged. The tagline is a disclosure control (native `<details>/<summary>` with a chevron); the
  three key points are collapsed by default but present in the initial HTML.
- The tool is never collapsed.
- "Static vs. dynamic", "How to create and test a QR code before printing", "Using UTM parameters" and the FAQ are
  separate collapsible sections, closed by default, independent of each other; headings stay `<h2>` (inside
  `<summary>`), content is in the initial HTML.
- Comparison: one table on all screen sizes (owner's request); the "Static QR code (this tool)" column is tinted
  with an accent header and check mark at rest; its accent frame appears (with the card glow) only while the table
  is hovered, pressed or focused. On narrow screens the table scrolls inside its card;
  the page itself does not overflow.
- UTM: paragraphs and the example URL break only after `?` and before `&` (`<wbr>`); the example is a `<pre>` that
  scrolls horizontally if ever needed. No page-wide horizontal overflow at 320/375/390/430 px (e2e).
- FAQ: the FAQ block opens to list the questions; each question then opens on its own (nested disclosure, owner's
  request). Header links "Guides" and "FAQ" (any page) scroll just below the sticky header and open that block; FAQ
  questions stay closed; the mobile menu closes after a tap. A collapsible "Guides" section above the FAQ links
  to the four English guide pages (marked hreflang="en" on non-English pages). The heading has no "?" ("Frequently asked questions"; owner's request, 2026-12-16).
- Donation section near the bottom (only when configured, see below).

## Donations

- Heading "Support NoRedirectQR" (vi: "Ủng hộ NoRedirectQR") with a neon glow in both themes; the brand name is
  colored like the logo ("NoRedirect" in the text color — white in dark mode — and "QR" in the accent). Text
  (owner's request, 2026-12-16): an independent, free project with no accounts and no paid tier; a small donation
  helps cover hosting and improvements; fully optional, every feature stays free. Donating unlocks nothing.
- **Verified checkout mode** (Implemented, Tested with fakes; **not configured, not live**): PayPal Smart Buttons,
  server-side order creation and capture, server-side verification, webhook, durable idempotent storage and a
  Telegram notification to the owner. The thank-you message ("Thank you for supporting NoRedirectQR.") is shown only
  for a server-verified completed capture. Pending, failed, cancelled, unverified and unknown states have their own
  neutral messages. Details: `PAYMENT_FLOW.md`.
- **PayPal.Me link mode** (Implemented, **active by default** with the owner's handle `mrkopaypal`, Tested: e2e):
  a link to `https://www.paypal.com/paypalme/mrkopaypal`. Nothing is verified, so after the link is opened the page
  shows only a conditional thank-you: "If you donated: you have helped keep the site running. Thank you for your
  contribution!" `NEXT_PUBLIC_PAYPAL_ME_HANDLE=off` hides the section.
- Contact: `noredirectqr@gmail.com` (default in `lib/site.ts`, overridable by `NEXT_PUBLIC_CONTACT_EMAIL`).

## Interaction states (Implemented, Tested: e2e §12)

- Desktop (real hover only): subtle glow on buttons, tabs, options, accordion controls (text glow for section
  headings and links), logo links, form fields. Warm orange in light mode, blue/violet in dark mode.
- Keyboard: 2 px accent outline plus a soft ring (`:focus-visible`), never glow alone.
- Touch: brief glow while pressed (`:active`); no hover rules apply, so nothing stays "stuck" after a tap.
- Selected tabs/options keep their accent border, background and a thin ring.
- Cards with an action (donation, comparison table) have no glow at rest; they glow on hover, while pressed, or while
  something inside has focus. The donation title keeps a static neon glow (no animation).
- Printing guide steps are toggle buttons (`aria-pressed`): first tap/click lights the card, the next turns it off.
- FAQ questions glow while open and stop glowing when closed.
- Header and footer logos use the same colors ("NoRedirect" text color, "QR" accent).

## English landing pages (Implemented, Tested: `npm test`, `test:routes`, `test:e2e` §15)

`/no-expiration`, `/no-sign-up`, `/safe-private-qr`, `/guide/qr-code-not-working-after-printing` (English only).
Each has its own title (≤ 60 chars), description (≤ 155), H1, lead, the embedded generator (after the article on the
guide, before it on the others), 550+ words of article and FAQ (article sections and the FAQ block are collapsible
and closed by default, like the home page; "Related guides" stays open), FAQPage + BreadcrumbList JSON-LD (WebApplication on
landing pages, Article on the guide), links to the other three, and is in the sitemap and `llms.txt`. Content must
stay true: no "ad-free", "open source", "works offline" or guaranteed-scan claims (unit test).

## Languages and SEO (Implemented, Tested: `test:i18n`, `test:routes`)

15 locales (`en` at `/`), separate URLs, canonical + hreflang, sitemap, JSON-LD (WebApplication + FAQPage), RTL for
Arabic. Non-English text is machine-assisted and needs native review, especially privacy, terms and payment copy.

## Advertising (Implemented, not configured)

Google AdSense only, off until a publisher ID is set. Two slots (below the tool, inside the guide), visually
separated from the download buttons and the donation section.

## Non-goals

Dynamic/redirecting QR codes, scan statistics, accounts, analytics, other ad networks, storing QR content
server-side.
