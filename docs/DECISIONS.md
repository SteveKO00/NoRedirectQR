# Decisions

Short records of non-obvious choices. Newest first.

## 2026-12-17 — security.txt and HSTS includeSubDomains
After an outside audit: `/.well-known/security.txt` (RFC 9116) lists the public contact email; its `Expires` is fixed
at build time to 360 days ahead, so any production deploy within a year keeps it valid. `next.config.ts` sends
`Strict-Transport-Security: max-age=63072000; includeSubDomains` (Vercel's default lacks includeSubDomains); no
`preload`, because leaving the preload list is slow. Not done on purpose: a Content-Security-Policy (AdSense loads
from many Google hosts and a strict policy would break ads; the site has no login or form that posts data) and
COOP/CORP. The audit's "no CMP" finding was a false positive: Google's EU consent message loads through the AdSense
script and is shown only to EEA/UK/Swiss visitors.

## 2026-12-17 — About page names the maker
The owner asked to be shown as "Mr.KO" with the YouTube channel `youtube.com/mrkoyt`, and to explain why the site
exists: they did not want QR codes locked after a 14-day free trial. The About page opens with a "Who made
NoRedirectQR" section in all 15 locales (non-English machine-assisted) and carries AboutPage/Person JSON-LD.
`DEFAULT_OPERATOR_NAME` in `lib/site.ts` also fills the operator in Privacy and Terms; `NEXT_PUBLIC_OPERATOR_NAME`
overrides it. The copy says "some" generators, names none, and makes no claim beyond the owner's reason.

## 2026-12-16 — Localized home titles and H1 use market search phrasing
The 14 non-English `meta.homeTitle`, `meta.homeDescription` and `hero.title` values were literal translations of
"static / no redirect". They now use the phrasing people type in each market (e.g. vi "tạo mã QR miễn phí, không
hết hạn", de "QR-Code kostenlos erstellen", ja "QRコード作成 無料"), keep the `| NoRedirectQR` suffix and stay at or
under about 60 characters. Chosen by judgment, without keyword-volume data; machine-assisted and awaiting native
review. zh-hant and ko titles use the search spelling "QR Code" / "QR코드" while body text keeps "QR 碼" / "QR 코드".
PNG size labels ("1024 px") render inside `<bdi dir="ltr">` (`ChoiceGroup ltrLabels`) so Arabic does not show
"px 1024".

## 2026-12-16 — "Guides" nav and section
The header link is plural ("Guides") because it now leads to a list of four guide pages, a collapsible section
above the FAQ on every home page. It no longer opens the comparison and printing sections (owner's report). The
guide pages are English only, so on other locales the links carry hreflang="en"/lang="en" and the intro says
"(in English)". Heading and intro are in all 15 message files (machine-translated, needs review).

## 2026-12-16 — Header anchors open their section; one scroll offset
"Guide" and "FAQ" landed 160 px below the header because `scroll-padding-top` on `html` and `scroll-mt-20` on the
target were added together; the per-element margins were removed so only `scroll-padding-top: 5rem` applies. Targets
marked `data-open-on-hash` open their top-level `<details>` on load and on in-page link clicks (also when the hash is
already active), so FAQ shows its question list without opening the questions. Landing-page sections and FAQ became
collapsible like the home page (owner's request); content stays in the server HTML.

## 2026-12-16 — English-only landing pages outside messages/
Owner chose English first for /no-expiration, /no-sign-up, /safe-private-qr and
/guide/qr-code-not-working-after-printing. Their content lives in `lib/landing/pages.ts` instead of the 15 message
files, so the i18n parity rule doesn't force 14 untranslated copies; no hreflang alternates are emitted, so no
alternate points to a missing page. Each page embeds the generator to serve search intent directly and has its own
article and FAQ to avoid thin or doorway pages. The guide puts the troubleshooting article before the generator.

## 2026-12-16 — US English copy rewrite, SEO titles, positive donation appeal
English home copy rewritten for US/EU readers (owner's request): keyword-led title and H1 ("Free static QR code
generator. No redirects."), labeled hero points, answer-first FAQ (Yes/No + reason in the first sentence, for search
snippets and AI answers), FAQ heading without "?", donation appeal changed from "may have to shut down" to
"independent, optional, every feature stays free" (replaces the 2026-12-15 wording). Not claimed: "ad-free"
(AdSense can still be enabled) and "open source" (no license). The 14 other locales were re-translated with AI for
the changed meaning (meta, hero, UTM heading, FAQ, donation); strings where only English style changed keep their
earlier translations. Planned, not built: landing pages /no-expiration, /no-sign-up, /safe-private-qr and
/guide/qr-code-not-working-after-printing.

## 2026-12-15 — Download filenames and duplicate downloads
Filenames carry the hostname (URL codes) or the QR type plus a local timestamp, so users can tell files apart and
no encoded data leaks into file names (`lib/qr/filename.ts`). Investigation showed the site itself started several
downloads on a fast double/triple click (old code: double-click SVG → 2 files, triple-click PNG → 3 files with the
same name). Fixed by ignoring `event.detail > 1` clicks plus a re-entry ref. Browser confirmation prompts
(e.g. Chrome's "multiple downloads" permission, Android's "download again?" for an existing filename, iOS Safari's
per-download confirmation) are browser behavior and are not bypassed.

## 2026-12-15 — CSS-only interaction glow
One stylesheet section instead of per-component classes, so every clickable element behaves the same. Hover is
gated by `(hover: hover) and (pointer: fine)` to avoid sticky hover on touch. Resting glows were removed (primary
button, selected options, donation card, neon title pulse) to avoid continuous glow; selected state stays distinct
via border/background/thin ring.

## 2026-12-15 — Owner revisions: table everywhere, nested FAQ, info buttons
- Comparison reverts to one table on all screens with the Static column highlighted (replaces the mobile-cards
  decision below). Narrow screens scroll the table inside its card.
- UTM section and the FAQ block are collapsible; FAQ questions stay individually collapsible inside (replaces the
  "no nested accordion" choice below). FAQ heading gets a "?" in every locale.
- Long helper texts moved behind "i" disclosure buttons (not tooltips, so touch and keyboard work). Safety/privacy
  essentials stay visible (logo formats/size and local processing, Wi-Fi password warning, shared-device history
  warning, scan-test reminder).

## 2026-12-15 — PayPal.Me link instead of verified checkout; owner's appeal text
The owner chose the PayPal.Me link (`mrkopaypal`, default in `lib/site.ts`) and an emotional appeal with a neon
heading. The owner's wording "the site is about to shut down" was phrased as "may have to shut down without more
support" so the public claim stays accurate; the owner can change it. A link cannot confirm payment, so the page
shows a conditional thank-you ("If you donated: …") after the link is opened, never an unconditional one. A donor
wall was discussed but not built: with PayPal.Me nobody can be verified, so names would have to be added manually by
the owner with each donor's consent (a JSON file is enough; no database needed).

## 2026-12-15 — Donation verification by merchant ID, not by username
The owner's PayPal reference is `@mrkopaypal`, but a username/PayPal.Me handle does not identify the REST API
recipient reliably. Orders set `payee.merchant_id` and the server checks the captured order's payee against
`PAYPAL_MERCHANT_ID`, set by the owner from their PayPal business settings.

## 2026-12-15 — Server re-fetches the order instead of trusting callbacks or webhook bodies
Browser callbacks can be forged and webhook payloads differ by event type. After a verified webhook or a capture
call, the server always calls `GET /v2/checkout/orders/{id}` and compares it with what it stored at creation.

## 2026-12-15 — Postgres (Neon HTTP driver) for idempotency
Vercel Functions have no durable memory or filesystem. A Postgres row per capture with an atomic claim
(`UPDATE … RETURNING`) gives exactly one sender. Neon was chosen because its Free plan needs no card and the HTTP
driver works in serverless functions; `@neondatabase/serverless` is the only new runtime dependency. Any Postgres
URL works. PGlite (dev dependency) runs the same SQL in tests.

## 2026-12-15 — Telegram delivery is at-least-once
Exactly-once is impossible if Telegram's response is lost. We accept a rare duplicate over a missed notification
and cap retries at 8 attempts.

## 2026-12-15 — Donation UI modes and off by default
Checkout mode needs public build-time flags; the API also requires full server config, so a half-configured
deployment fails closed (503, error message, never "thank you"). A PayPal.Me link mode exists for owners who do not
want a database; it never shows a thank-you message because nothing is verified.

## 2026-12-15 — Native `<details>` for collapsible content
Content stays in the server-rendered HTML (SEO, no-JS), and keyboard/screen-reader behavior is native. Each section
is independent (no shared accordion). The FAQ keeps one `<details>` per question and is not wrapped in an outer
disclosure, to avoid nested accordions.

## 2026-12-15 — Responsive comparison via two layouts from one data source
A 3-column table is unreadable at 320 px. Cards render from the same `content.comparison` data; the inactive
layout is `display:none`, which also hides it from assistive technology.

## 2026-12-15 — UTM text breaks only at separators
`<wbr>` after `?` and before `&` instead of `break-all`, so `utm_campaign=spring_sale` is never split mid-word.
The example is a `<pre>` with horizontal scrolling as a fallback.

## 2026-12-15 — Contact email default in code
`noredirectqr@gmail.com` was provided by the owner for public use, so it is the default in `lib/site.ts`;
`NEXT_PUBLIC_CONTACT_EMAIL` still overrides it.

## Earlier (initial build)
- English at `/`, other locales under `/{code}`; `/en/*` redirects. No automatic language redirects.
- QR library is given a UTF-8 byte string in byte mode to fix non-Latin encoding.
- AdSense code paths render nothing until IDs are configured; IDs are never invented.
