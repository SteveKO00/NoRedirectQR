# Donation payment flow

**Status (2026-12-15):** Implemented in code and tested with automated tests that fake PayPal and Telegram and use
an in-memory Postgres (PGlite). **Not configured and not live**: no PayPal app, merchant ID, webhook, database or
Telegram bot has been connected, and no PayPal sandbox call has been made (the build environment cannot reach
PayPal). The owner chose the **PayPal.Me link mode** (2026-12-15); the verified checkout below stays in the code, disabled.
Setup steps: `docs/HUONG-DAN-TRIEN-KHAI.md` §7.

## Modes (build-time, `lib/site.ts → donations.mode`)

| Mode | Enabled by | Behavior |
| --- | --- | --- |
| `off` | `NEXT_PUBLIC_PAYPAL_ME_HANDLE=off` | Section not rendered. |
| `link` (default) | handle `mrkopaypal` in `lib/site.ts`, or `NEXT_PUBLIC_PAYPAL_ME_HANDLE` | PayPal.Me link. No verification, no notification; only a conditional "If you donated: … thank you" after the link is opened. |
| `checkout` | `NEXT_PUBLIC_DONATIONS_CHECKOUT=true` + `NEXT_PUBLIC_PAYPAL_CLIENT_ID` | Verified flow below. The API additionally needs the full server config (`DONATIONS_ENABLED=true` etc.), otherwise it answers 503 and the UI shows an error. |

The PayPal account reference `@mrkopaypal` is **not** used as proof of the recipient. Verification uses the
**PayPal Merchant ID** (`PAYPAL_MERCHANT_ID`) of the account that owns the REST app, set by the owner.

## Verified checkout flow

1. Visitor picks an amount (presets 3/5/10/25 USD or 1–1,000 USD custom) and clicks the button. Only then the PayPal
   JS SDK is loaded.
2. `createOrder` → `POST /api/donations/orders {amount, currency}`. The server validates the amount as a decimal
   string → integer cents (no floats), creates a PayPal order (intent CAPTURE, `payee.merchant_id`, random
   `custom_id`, `PayPal-Request-Id`), and stores `order_id, custom_id, env, amount_minor, currency` **before**
   returning the order ID.
3. `onApprove` → `POST /api/donations/orders/{id}/capture`. The server captures (idempotent request ID) only if the
   stored status allows it, then **re-fetches the order from PayPal** (`GET /v2/checkout/orders/{id}`) and
   evaluates it (`evaluateOrder` in `lib/donations/process.ts`). A result is `mismatch` (shown as "could not
   confirm") if any of these differ from what was stored/configured: environment, order ID, exactly one purchase
   unit, payee merchant ID, `custom_id`, order amount and currency, exactly one capture, capture amount and
   currency, capture ID, or an unknown status.
4. Status mapping: capture `COMPLETED` → `completed`; `PENDING` → `pending`; `DECLINED`/`FAILED` → `failed`;
   `REFUNDED`/`PARTIALLY_REFUNDED` → `refunded` (shown as failed); no capture → `created` (or `failed` if voided).
   The browser only receives `completed | pending | failed | unverified | not_found`.
5. Only `completed` shows "Thank you for supporting NoRedirectQR." Pending is polled a few times via
   `GET /api/donations/orders/{id}` (which re-verifies with PayPal). Cancel/error never show success.

## Webhook (`POST /api/paypal/webhook`)

- Body read as raw text (≤200 KB). Signature verified with PayPal's documented
  `POST /v1/notifications/verify-webhook-signature` using the transmission headers and `PAYPAL_WEBHOOK_ID`; the raw
  body is embedded unchanged. Anything but `SUCCESS` → 400, nothing stored.
- Handled events: `PAYMENT.CAPTURE.*` (order from `supplementary_data.related_ids.order_id`),
  `CHECKOUT.ORDER.APPROVED` (fallback capture if the browser closed) and `CHECKOUT.ORDER.COMPLETED`. Others → 200
  `ignored_event_type`.
- The webhook payload is never trusted for amounts/status: the server always re-fetches the order and runs the same
  evaluation. Orders not created by this site (e.g. PayPal.Me) → 200 `unknown_order`, never notified.
- Event IDs are recorded; an event already processed → 200 `duplicate_event`.
- If the Telegram notification failed or is in progress, the webhook answers 500 so PayPal retries later.

## Storage (Postgres, `lib/donations/store.ts`)

Tables (created on first use, `CREATE TABLE IF NOT EXISTS`):

- `donation_orders(order_id PK, custom_id UNIQUE, paypal_env, amount_minor, currency, status, capture_id UNIQUE, …)`
  — status never moves backwards from `completed` except to `refunded`.
- `donation_notifications(capture_id PK, order_id, amount_minor, currency, captured_at, state, attempts, last_error,
  claimed_at, sent_at)` — states `pending → sending → sent`, or `failed` (retry) / `abandoned` after 8 attempts.
- `paypal_webhook_events(event_id PK, event_type, order_id, outcome, received_at, processed_at)`.

Idempotency is enforced by the database, not memory or files: the notification row is created with
`INSERT … ON CONFLICT DO NOTHING`, and a sender must win an atomic
`UPDATE … SET state='sending' … WHERE state IN ('pending','failed') OR (state='sending' AND claimed_at older than 5 min) RETURNING`.
Only the winner calls Telegram, so concurrent capture + webhook + retries produce one message.

## Telegram notification

Sent only when: the capture is `COMPLETED` per PayPal, the order passed all checks above, and the capture's
notification row was claimed (not already sent). Content: amount, currency, capture ID, time (plus "SANDBOX TEST" in
sandbox). No names, emails or other payer data.

**Known duplicate risk:** if Telegram accepts the message but the response is lost (timeout/network), the row stays
`sending`/`failed` and a later retry sends it again. This is at-least-once delivery; exactly-once is impossible
without Telegram-side deduplication. Duplicates are rare and visible (same capture ID).

## Configuration (server-side env vars, never in Git)

`DONATIONS_ENABLED=true`, `PAYPAL_ENV` (`sandbox`|`live`), `NEXT_PUBLIC_PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`,
`PAYPAL_WEBHOOK_ID`, `PAYPAL_MERCHANT_ID`, `DATABASE_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`.
Missing or malformed → donations API disabled (503). Logs are JSON and pass through `redact()` (removes the client
secret, bot token, database URL).

## Security notes and limitations

- No endpoint can send arbitrary Telegram messages: Telegram is only called after PayPal verification.
- `POST /api/donations/orders` rejects cross-origin browser requests but is otherwise public; each call creates a
  PayPal order and a DB row. There is no rate limit yet — consider Vercel Firewall rate limiting before going live.
- Only USD is supported.
- Refunds after a sent notification do not send a second message.
- The concurrency test runs against PGlite, which serializes queries; it checks the logic, not true parallel
  Postgres behavior (the atomic `UPDATE … RETURNING` is what guarantees it on real Postgres).

## Tests (`tests/donations.test.ts`, 26 tests)

Money parsing/validation, config validation, log redaction, order creation, completed+matched (one message),
pending → webhook completed, declined, failed, cancelled/voided, refund, wrong amount/currency/payee/custom_id,
unknown and foreign orders, invalid signature, missing headers, ignored event types, APPROVED fallback capture,
duplicate events, 5 concurrent processors, Telegram failure → retry, abandonment after 8 attempts, no secrets in
logs. `scripts/check-routes.mjs` checks that all four endpoints answer 503 when not configured.
