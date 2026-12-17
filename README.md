# NoRedirectQR

Free static QR code generator for **noredirectqr.com**. The QR code contains the user's data directly — no
short link, no redirect through this site, no expiration set by us, no watermark, no login. QR content and logos
are processed only in the browser.

- Types: URL (with optional UTM tags), Wi-Fi, plain text, email (`mailto:`), vCard 3.0
- Styling: colors with contrast warnings, dot/eye styles, centered logo (forces error correction H)
- Export: PNG 512 / 1024 / 2048, SVG (logo embedded as a PNG data URI), copy image to clipboard
- Optional local history (off by default, max 10 items, Wi-Fi passwords only with a separate opt-in)
- 15 languages with separate URLs, pre-rendered HTML, canonical + hreflang, sitemap, RTL for Arabic
- Light ("warm") and dark ("electric") themes, keyboard accessible, respects reduced motion
- Google AdSense support that stays completely off until configured
- Optional voluntary donations via PayPal with server-side verification and a Telegram notification to the owner
  (implemented and tested with fakes; **off until configured**, see [`docs/PAYMENT_FLOW.md`](docs/PAYMENT_FLOW.md)).
  Currently the site shows a simple PayPal.Me link (`mrkopaypal`) instead.

> Vietnamese setup guide for deployment, AdSense, CMP, Google Search Console and donations:
> [`docs/HUONG-DAN-TRIEN-KHAI.md`](docs/HUONG-DAN-TRIEN-KHAI.md)
>
> Project docs: [`CLAUDE.md`](CLAUDE.md) (working rules), [`docs/PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md),
> [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/PAYMENT_FLOW.md`](docs/PAYMENT_FLOW.md),
> [`docs/BUSINESS_MODEL.md`](docs/BUSINESS_MODEL.md), [`docs/ROADMAP.md`](docs/ROADMAP.md),
> [`docs/DECISIONS.md`](docs/DECISIONS.md)

## Tech stack

Next.js (App Router, static generation) · TypeScript · Tailwind CSS v4 · `qr-code-styling` (client-side) ·
`qrcode-generator` (module count for the quiet zone) · Vitest · Playwright + jsQR for end-to-end decoding tests.
Donations only: `@neondatabase/serverless` (Postgres over HTTP) at runtime, `@electric-sql/pglite` in tests.

## Run locally

Requires Node.js 20.9 or newer (tested with Node 22).

```bash
npm install
cp .env.example .env.local   # optional, every variable may stay empty
npm run dev                  # http://localhost:3000
```

## Build and checks

```bash
npm run lint        # ESLint
npm run typecheck   # tsc --noEmit
npm test            # unit tests (payload, escaping, UTM, quality checks, i18n helpers, donation flow with fakes)
npm run test:i18n   # every messages/*.json has the same keys, arrays and placeholders as en.json
npm run build       # production build (all pages are pre-rendered)
npm start           # serve the build on :3000

# With the production server running:
npm run test:e2e     # Playwright: generates PNG/SVG files and decodes them with jsQR
npm run test:routes  # status codes, redirects, canonical/hreflang, JSON-LD, sitemap, robots, links,
                     # collapsed content present in HTML, donation API disabled (503) when not configured
```

`test:e2e` needs Playwright with Chromium. It tries `$PLAYWRIGHT_MODULE`, then a locally installed `playwright`
package, then a global install path. To install it locally: `npm i -D playwright && npx playwright install chromium`.
Set `BASE_URL` to test another server (default `http://localhost:3000`).

## Environment variables

`NEXT_PUBLIC_*` variables are public build-time values. **Never put secrets in them.** See `.env.example`.

| Variable | Purpose | When empty |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Canonical origin for canonical/hreflang/sitemap/OG | `https://noredirectqr.com` |
| `NEXT_PUBLIC_OPERATOR_NAME` | Operator name on the About page, Privacy Policy and Terms | `Mr.KO` (owner-provided default in `lib/site.ts`) |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Public contact email (Contact + legal pages) | `noredirectqr@gmail.com` |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | AdSense publisher ID `ca-pub-…` | No AdSense script, meta tag or ads.txt |
| `NEXT_PUBLIC_ADSENSE_SLOT_TOOL` | Ad unit below the generator | Slot not rendered |
| `NEXT_PUBLIC_ADSENSE_SLOT_CONTENT` | Ad unit inside the guide content | Slot not rendered |

| `NEXT_PUBLIC_DONATIONS_CHECKOUT` | `true` shows the verified PayPal checkout (needs the client ID below) | No checkout |
| `NEXT_PUBLIC_PAYPAL_CLIENT_ID` | PayPal REST app client ID (public by design) | No checkout |
| `NEXT_PUBLIC_PAYPAL_ME_HANDLE` | PayPal.Me handle for the link mode (no verification); `off` hides it | `mrkopaypal` |

Server-only donation variables (secrets; set them in Vercel as *Sensitive*, never commit them):
`DONATIONS_ENABLED`, `PAYPAL_ENV`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID`, `PAYPAL_MERCHANT_ID`,
`DATABASE_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`. If any is missing or malformed, the donation API answers
503 and no payment can be processed. Details: [`docs/PAYMENT_FLOW.md`](docs/PAYMENT_FLOW.md).

Malformed values are ignored rather than guessed. Because they are build-time values, **redeploy after changing
them**.

## Deploy to Vercel

1. Import the GitHub repository in Vercel (Add New → Project). Framework preset: Next.js; defaults are fine.
2. Add the environment variables above (Project → Settings → Environment Variables), at least for Production.
3. Deploy. Every page is static. The only server functions are the donation API routes, which stay disabled
   (503) until configured.
4. Domain: Project → Settings → Domains → add `noredirectqr.com` and `www.noredirectqr.com`; set one to redirect to
   the other (the canonical URLs use `https://noredirectqr.com`). Create the DNS records Vercel shows at your
   registrar and wait for verification and the TLS certificate.

## Project structure

```
app/(en)/…                 English pages at the root (/ , /about, /contact, /privacy, /terms)
app/(i18n)/[locale]/…      Other languages (/vi, /ja, …), statically generated
app/sitemap.ts robots.ts   sitemap.xml and robots.txt
app/ads.txt/route.ts       ads.txt (404 until a publisher ID is configured)
app/llms.txt/route.ts      short plain-text site summary
components/generator/      The QR tool (client component), history
components/layout/         Header, footer, language menu & suggestion banner, theme toggle
components/ads/            AdSense script and ad slot
components/donate/         Donation section (client)
app/api/                   Donation API routes and PayPal webhook (Node.js functions)
lib/donations/             Server-only PayPal, verification, storage, Telegram logic
tests/                     Vitest unit tests
lib/qr/                    Payload builders, escaping, quality checks, rendering, logo processing
lib/i18n/                  Locale config, dictionaries with English fallback
messages/*.json            All UI and content text, one file per language
scripts/                   i18n, route and end-to-end checks
```

## Languages

`en` (default, at `/`), `vi`, `zh-hans`, `zh-hant`, `ja`, `ko`, `es`, `pt`, `fr`, `de`, `ru`, `ar` (RTL), `hi`,
`id`, `th`. `/en/*` permanently redirects to the root. Visitors are never redirected by IP or browser language; on
the first visit a dismissible banner suggests a matching language, and the choice is remembered.

Translations other than English were machine-assisted and **must be reviewed by the site owner**, especially the
Privacy Policy and Terms. Non-English legal pages show a note referring to the English version.

To add a language:

1. Copy `messages/en.json` to `messages/<code>.json` and translate every value (keep `{placeholders}`).
2. Add the code to `locales` and `localeInfo` in `lib/i18n/config.ts`, and a loader in `lib/i18n/dictionaries.ts`.
3. Run `npm run test:i18n`, `npm run build` and `npm run test:routes` (update the locale list in
   `scripts/check-routes.mjs`).

## Privacy design notes

- QR content and logos never leave the browser: no backend for QR content, no analytics, no error tracking.
  Content is not put in page URLs. The e2e test fails if typed test content appears in any network request.
- The only server-side code handles donations (when enabled): it stores PayPal order/capture IDs, amount, currency,
  status and timestamps in Postgres and sends the owner a Telegram message with amount, currency, capture ID and
  time. The PayPal script loads only after a visitor clicks the donation button.
- Logos are re-rasterized through a canvas to a PNG (max 512 px), which also strips SVG scripts and metadata.
- `localStorage` keys: `nrq-theme`, `nrq-lang`, `nrq-lang-banner-dismissed`, `nrq-history-enabled`,
  `nrq-history-secrets`, `nrq-history-v1`.
- Hosting (Vercel) and, when enabled, Google AdSense, PayPal, the database host and Telegram process data; the
  Privacy Policy says so.

## QR technical notes

- `qr-code-styling` 1.9.2 encodes characters with `charCode & 0xff`, which corrupts non-Latin text. The app passes
  a UTF-8 byte string and forces byte mode, so Unicode URLs, Vietnamese, CJK, Arabic and emoji decode correctly
  (verified by the e2e tests).
- The quiet zone is 4 modules on every export.
- With a logo, error correction is forced to H and the logo is centered with a margin, never over the finder
  patterns. This improves robustness but does not guarantee every phone will scan it; the UI says so.
- SVG exports with a logo embed it as `<image href="data:image/png;base64,…">`. Browsers, Figma, Illustrator and
  Inkscape handle this; some older editors, plotters or cutting software ignore embedded raster images.

## Crawlers

`robots.txt` allows all crawlers (search engines and AI crawlers) and points to the sitemap. Nothing is blocked.
`llms.txt` is provided as a convenience; it is not a standard that guarantees anything.

## License

No license has been chosen yet. All rights reserved by the site owner until one is added.
