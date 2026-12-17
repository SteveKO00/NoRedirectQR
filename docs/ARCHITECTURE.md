# Architecture

## Overview

- **Next.js 16 App Router**, TypeScript, Tailwind CSS v4. All pages are statically pre-rendered (75 pages:
  5 pages × 15 locales). There is no server-side code for pages.
- **Server code exists only for donations**: four Node.js route handlers under `app/api/` (dynamic, `no-store`).
  They return `503 donations_disabled` unless the full server configuration is present. The site is therefore not
  "serverless-free": when donations are enabled, Vercel Functions, a Postgres database, PayPal and Telegram are
  involved.
- **QR generation is 100% client-side** (`qr-code-styling`), never sent to a server.

## Layout

```
app/(en)/…                    English pages at /, /about, /contact, /privacy, /terms
app/(en)/no-expiration … guide/qr-code-not-working-after-printing/  English-only landing pages
app/(i18n)/[locale]/…         Other locales, generateStaticParams + dynamicParams=false
app/api/donations/orders/route.ts               POST create order
app/api/donations/orders/[id]/capture/route.ts  POST capture + verify
app/api/donations/orders/[id]/route.ts          GET re-verify status (pending polling)
app/api/paypal/webhook/route.ts                 POST PayPal webhook
app/sitemap.ts robots.ts ads.txt/ llms.txt/     SEO and ads files
app/.well-known/security.txt/                     RFC 9116 contact file (Expires = build date + 360 days)
components/pages/HomePage.tsx  Home page (server component): hero, generator, guide, UTM, FAQ, donation
components/pages/LandingPage.tsx  Landing/guide template: breadcrumb, hero, embedded generator, article, FAQ, related
components/generator/          QR tool (client), history
components/donate/DonationSection.tsx  Donation UI (client)
components/layout/ ads/ content/  (content/Collapsible.tsx: shared collapsible section; content/HashSectionOpener.tsx:
                               opens [data-open-on-hash] targets such as #guides and #faq when their hash is visited)
lib/qr/                        Payload builders, escaping, quality checks, rendering, logo processing
lib/i18n/                      Locale config, dictionary loading, format()
lib/site.ts                    Public build-time config (site URL, contact, AdSense, donation display mode)
lib/donations/                 Server-only donation logic (see PAYMENT_FLOW.md)
lib/landing/pages.ts           English-only landing page content (not in messages/, see i18n)
messages/*.json                All UI and content text, one file per locale (identical key structure)
scripts/                       check-i18n, check-routes, e2e (Playwright + jsQR)
tests/                         Vitest unit tests (payload, filename, landing content, donations)
```

## Rendering and accessibility notes

- Collapsible content uses native `<details>/<summary>`: works without JavaScript, content is in the HTML, keyboard
  (Enter/Space) and screen readers get the expanded state natively. Chevrons rotate with `group-open:`.
- The quick PNG button tracks "freshness" in `QrGenerator.tsx`: the preview state stores the exact
  `{payload, style}` object it was rendered from; the button is enabled only when that matches the current memoized
  target.
- Comparison: a single table in a horizontally scrollable card (`role="region"`, focusable for keyboard scrolling).
- Info controls: `useInfo` / `InfoButton` / `InfoPanel` in `components/generator/fields.tsx` (disclosure pattern,
  panel in normal flow, `hidden` when closed). `TextField`, `ChoiceGroup` and `Toggle` accept an `info` prop.
- Interaction glow lives in `app/globals.css` ("Interaction glow"): selector lists for clickable elements, hover
  rules inside `@media (hover: hover) and (pointer: fine)`, `:active` press state, `.glow-card` for cards,
  `.ix-text` for text-glow summaries, `.ix-logo` for logo links. Theme colors via `--glow-hover`, `--glow-press`,
  `--glow-selected`, `--text-glow`. Reduced motion is handled by the global transition override.
- `.static-col` (comparison column frame on use), `.glow-on` (toggled cards, `components/content/GlowToggleCard.tsx`)
  and `.faq-item[open]` (open FAQ questions) are defined in the same section.
- Nested `<details>` (FAQ block + questions) use a named Tailwind group (`group/faq`) so inner icons do not react to
  the outer section opening.

## i18n

`messages/en.json` is the source; every other file must have identical keys, array lengths and `{placeholders}`
(`scripts/check-i18n.mjs`). Missing keys fall back to English at load time.

Exception: the four landing pages are English only (owner's decision, 2026-12-16). Their text lives in
`lib/landing/pages.ts`, not in `messages/`. They have a canonical but no hreflang alternates, are listed in the sitemap
without alternates, and appear only in the English footer ("Guides"). The language menu on them links to each
locale's home page. To translate one later, move its text into `messages/*.json`, add localized routes and hreflang.

## Configuration

- Public build-time values (`NEXT_PUBLIC_*`) are read in `lib/site.ts`. Malformed values are ignored. Changing them
  requires a redeploy.
- Server-only donation secrets are read in `lib/donations/config.ts` at request time (`server-only` import guard).
  See README and `.env.example` for the full list.

## External services

| Service | When | Data |
| --- | --- | --- |
| Vercel | always (hosting) | standard request logs |
| Google AdSense | only if configured | per Google's policies, consent where required |
| PayPal (JS SDK + REST API) | only in donation checkout mode, SDK loads after a click | payment data handled by PayPal |
| Postgres (e.g. Neon, not provisioned) | only in checkout mode | order/capture IDs, amount, currency, status, timestamps |
| Telegram Bot API | only in checkout mode | amount, currency, capture ID, time |
