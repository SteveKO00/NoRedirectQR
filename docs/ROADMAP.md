# Roadmap

## Done (in code, on `main`)

- Static QR generator (5 types, styling, logo, PNG/SVG/copy, local history), 15 locales, SEO, legal pages.
- AdSense support (off until configured).
- Compact home page: collapsible hero points, comparison and printing guide; mobile comparison cards; UTM wrapping.
- Quick "Download PNG" button below the input.
- Donation section + verified PayPal flow + Telegram notification (tested with fakes, off).
- Project docs (`CLAUDE.md`, `docs/`).
- US English copy rewrite; four English-only landing pages with the embedded generator.

## Next — needs the owner

1. Done 2026-12-17: work merged into `main` (Production deploys from `main`); `noredirectqr.com` attached (DNS at
   Cloudflare, `www` redirects to the apex).
2. Review machine translations (privacy, terms, donation copy first).
3. Decide on donations: approve a database (e.g. Neon Free), create a PayPal app + webhook (sandbox first) and a
   Telegram bot, set env vars, run a real sandbox payment end to end, then switch to live.
   Or use the simpler PayPal.Me link mode.
4. AdSense: publisher ID configured on Production (2026-12-17; script, meta tag and `/ads.txt` live). Next:
   site verified and review requested; EU consent message published (2026-12-17). Next: add slot IDs after approval.
5. Search Console verified and sitemap submitted (2026-12-17); after 4–8 weeks, translate the landing
   pages that get impressions.

## Later (ideas, not committed)

- Rate limiting for `POST /api/donations/orders` (Vercel Firewall) before live donations.
- Scheduled retry for notifications stuck in `failed` when no further webhook arrives.
- Optional currencies other than USD.
