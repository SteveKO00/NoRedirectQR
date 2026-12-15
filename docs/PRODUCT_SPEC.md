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
- A small secondary **"Download PNG (N px)" button below the input area**. It appears only when the content is valid
  and is enabled only when the preview was rendered from the current input and style, so it never exports an older
  QR. It reuses the main PNG export and the selected size. The main export buttons remain.
- Optional local history (off by default, max 10, Wi-Fi passwords only with a separate opt-in).
- QR content and logos never leave the browser (e2e test fails on leaks in network requests).

## Home page layout (Implemented, Tested: `test:routes`, `test:e2e`)

- Hero: H1 and CTA unchanged. The tagline is a disclosure control (native `<details>/<summary>` with a chevron); the
  three key points are collapsed by default but present in the initial HTML.
- The tool is never collapsed.
- "Static vs. dynamic" and "How to create and test a QR code before printing" are separate collapsible sections,
  closed by default, independent of each other, headings stay `<h2>` (inside `<summary>`), content in initial HTML.
- Comparison: table on ≥640 px; stacked cards (Static highlighted, Dynamic muted) below 640 px, from the same data.
  The hidden layout uses `display:none`, so it is also hidden from assistive technology.
- UTM: paragraphs and the example URL break only after `?` and before `&` (`<wbr>`); the example is a `<pre>` that
  scrolls horizontally if ever needed. No page-wide horizontal overflow at 320/375/390/430 px (e2e).
- FAQ: one `<details>` per question (closed by default). The FAQ block itself is not wrapped in another accordion,
  to avoid nested disclosures (see DECISIONS).
- Donation section near the bottom (only when configured, see below).

## Donations

- Heading "Help NoRedirectQR stay alive" (vi: "Giúp NoRedirectQR Sống") with a neon glow in both themes. Text
  (owner's request, 2026-12-15): the site lacks funds for running costs and may have to shut down without more
  support. Donating stays optional and unlocks nothing; the tool works the same without donating.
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

## Languages and SEO (Implemented, Tested: `test:i18n`, `test:routes`)

15 locales (`en` at `/`), separate URLs, canonical + hreflang, sitemap, JSON-LD (WebApplication + FAQPage), RTL for
Arabic. Non-English text is machine-assisted and needs native review, especially privacy, terms and payment copy.

## Advertising (Implemented, not configured)

Google AdSense only, off until a publisher ID is set. Two slots (below the tool, inside the guide), visually
separated from the download buttons and the donation section.

## Non-goals

Dynamic/redirecting QR codes, scan statistics, accounts, analytics, other ad networks, storing QR content
server-side.
