# CLAUDE.md — working rules for NoRedirectQR

NoRedirectQR (noredirectqr.com) is a free static QR code generator. QR content is encoded directly and generated in
the browser; the site never adds its own redirect. Next.js App Router + TypeScript + Tailwind v4, 15 locales,
optional AdSense, optional PayPal donations with server-side verification.

## Before you change anything

1. Read this file and the docs relevant to the task:
   - [`docs/PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md) — what the product does and must not do
   - [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — code layout, rendering, i18n, server parts
   - [`docs/PAYMENT_FLOW.md`](docs/PAYMENT_FLOW.md) — donations, PayPal verification, webhook, Telegram
   - [`docs/BUSINESS_MODEL.md`](docs/BUSINESS_MODEL.md), [`docs/ROADMAP.md`](docs/ROADMAP.md),
     [`docs/DECISIONS.md`](docs/DECISIONS.md)
   - [`docs/HUONG-DAN-TRIEN-KHAI.md`](docs/HUONG-DAN-TRIEN-KHAI.md) — owner's setup guide (Vietnamese)
2. **Documentation does not replace code inspection.** Always read the actual code, configuration
   (`next.config.ts`, `lib/site.ts`, `lib/donations/config.ts`, `.env.example`) and tests before acting. If the docs
   and the code disagree, the code is what runs: fix the docs (or the code) and say which.
3. Check `git status` and the current branch first. Do not overwrite unrelated changes, force push or rewrite
   history.

## After a task

- Update the docs when the task changes documented behavior, architecture, configuration, setup steps or decisions
  (add an entry to `docs/DECISIONS.md` for non-obvious choices).
- Keep docs accurate and concise. Always distinguish **implemented** (code exists), **configured** (env/accounts set
  up), **tested** (which test, where) and **planned**. Never describe something as live or verified unless it was.
- Run the checks below and report real results, including failures and anything you could not run.

## Hard rules

- **Never record secrets in documentation or Git** (tokens, client secrets, webhook IDs tied to secrets, database
  URLs, Telegram bot tokens/chat IDs, private keys). Never ask the owner to paste secrets into chat; they set them as
  Vercel environment variables. Never print secret values in logs.
- QR content stays in the browser. Do not add analytics, tracking, other ad networks or a backend for QR content.
- Do not invent account data: AdSense IDs, PayPal merchant IDs, company names, addresses, legal status, test or
  deployment results.
- Do not provision paid services without explaining the cost and getting the owner's approval.
- The donation success message may only be shown for a status that the server verified with PayPal
  (see `docs/PAYMENT_FLOW.md`). Donating must never be required or implied to be required.
- Every new UI string goes into **all 15** `messages/*.json` files (`npm run test:i18n` enforces parity).
  Exception: the English-only landing pages in `lib/landing/pages.ts` (see `docs/ARCHITECTURE.md` → i18n).
  Non-English text is machine-assisted unless the owner says otherwise; flag it for review.
- Keep the current structure (`app/`, `components/`, `lib/`; no `src/`). Avoid new dependencies and unrelated
  refactors. No model identifiers in the repo.

## Checks

```bash
npm run lint && npm run typecheck && npm test && npm run test:i18n && npm run build
npm start &                     # then, against the running build:
npm run test:routes && npm run test:e2e
```

`npm test` includes `tests/donations.test.ts` (PayPal and Telegram faked, Postgres via PGlite in memory).
`test:e2e` needs Playwright + Chromium (see README).

## Git and deployment

- `main` is the production branch (PR #2 merged the work branch on 2026-12-17). Work on a branch and open a PR into
  `main`; do not push to `main` without the owner's approval.
- Vercel project `noredirectqr` is linked to the GitHub repo: pushes to `main` deploy Production
  (`noredirectqr.com`), other branches create Previews. Check the real deployment
  status before reporting it.
