/**
 * Durable donation storage in PostgreSQL. All idempotency relies on database constraints and
 * single-statement conditional updates, so concurrent serverless invocations and repeated webhook
 * deliveries cannot double-process a capture.
 *
 * Only payment metadata is stored (PayPal order/capture IDs, amount, currency, status, times).
 * No payer name, email or address is stored.
 */

export interface Db {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
}

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS donation_orders (
  order_id      TEXT PRIMARY KEY,
  custom_id     TEXT NOT NULL UNIQUE,
  paypal_env    TEXT NOT NULL,
  amount_minor  INTEGER NOT NULL CHECK (amount_minor > 0),
  currency      TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'created',
  capture_id    TEXT UNIQUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS donation_notifications (
  capture_id    TEXT PRIMARY KEY,
  order_id      TEXT NOT NULL REFERENCES donation_orders(order_id),
  amount_minor  INTEGER NOT NULL,
  currency      TEXT NOT NULL,
  captured_at   TEXT,
  state         TEXT NOT NULL DEFAULT 'pending',
  attempts      INTEGER NOT NULL DEFAULT 0,
  last_error    TEXT,
  claimed_at    TIMESTAMPTZ,
  sent_at       TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS paypal_webhook_events (
  event_id      TEXT PRIMARY KEY,
  event_type    TEXT NOT NULL,
  order_id      TEXT,
  outcome       TEXT,
  received_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at  TIMESTAMPTZ
);
`;

/** Order states. Only "completed" means a verified, matching, completed capture. */
export type OrderStatus = "created" | "pending" | "completed" | "failed" | "mismatch" | "refunded";

export interface StoredOrder {
  order_id: string;
  custom_id: string;
  paypal_env: string;
  amount_minor: number;
  currency: string;
  status: OrderStatus;
  capture_id: string | null;
}

export const MAX_NOTIFY_ATTEMPTS = 8;
/** A claim older than this is considered abandoned (e.g. the function was killed mid-send). */
export const NOTIFY_CLAIM_TIMEOUT_SECONDS = 300;

let schemaReady: WeakMap<Db, Promise<void>> = new WeakMap();

export async function ensureSchema(db: Db): Promise<void> {
  let p = schemaReady.get(db);
  if (!p) {
    p = (async () => {
      for (const stmt of SCHEMA_SQL.split(";").map((s) => s.trim()).filter(Boolean)) await db.query(stmt);
    })();
    schemaReady.set(db, p);
    p.catch(() => schemaReady.delete(db));
  }
  return p;
}

export function resetSchemaCache() {
  schemaReady = new WeakMap();
}

export async function insertOrder(
  db: Db,
  o: { orderId: string; customId: string; paypalEnv: string; amountMinor: number; currency: string },
): Promise<void> {
  await db.query(
    `INSERT INTO donation_orders (order_id, custom_id, paypal_env, amount_minor, currency)
     VALUES ($1, $2, $3, $4, $5)`,
    [o.orderId, o.customId, o.paypalEnv, o.amountMinor, o.currency],
  );
}

export async function getOrder(db: Db, orderId: string): Promise<StoredOrder | null> {
  const rows = await db.query<StoredOrder>(
    `SELECT order_id, custom_id, paypal_env, amount_minor, currency, status, capture_id
       FROM donation_orders WHERE order_id = $1`,
    [orderId],
  );
  return rows[0] ? { ...rows[0], amount_minor: Number(rows[0].amount_minor) } : null;
}

/**
 * Records the status PayPal reported. A "completed" order is never moved back to an earlier state
 * by a stale read; it can only move on to "refunded".
 */
export async function updateOrderStatus(db: Db, orderId: string, status: OrderStatus, captureId: string | null) {
  await db.query(
    `UPDATE donation_orders
        SET status = CASE
              WHEN status = 'completed' AND $2 NOT IN ('completed', 'refunded') THEN status
              WHEN status = 'refunded' THEN status
              ELSE $2 END,
            capture_id = COALESCE(capture_id, $3),
            updated_at = now()
      WHERE order_id = $1`,
    [orderId, status, captureId],
  );
}

/** Creates the notification record once per capture. Returns true only for the first caller. */
export async function createNotification(
  db: Db,
  n: { captureId: string; orderId: string; amountMinor: number; currency: string; capturedAt: string | null },
): Promise<boolean> {
  const rows = await db.query(
    `INSERT INTO donation_notifications (capture_id, order_id, amount_minor, currency, captured_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (capture_id) DO NOTHING
     RETURNING capture_id`,
    [n.captureId, n.orderId, n.amountMinor, n.currency, n.capturedAt],
  );
  return rows.length === 1;
}

export interface NotificationRow {
  capture_id: string;
  order_id: string;
  amount_minor: number;
  currency: string;
  captured_at: string | null;
  attempts: number;
}

/**
 * Atomically claims a notification for sending. Exactly one concurrent caller can win; a claim that
 * was abandoned (older than the timeout) can be taken over, and failed sends can be retried until
 * MAX_NOTIFY_ATTEMPTS.
 */
export async function claimNotification(db: Db, captureId: string): Promise<NotificationRow | null> {
  const rows = await db.query<NotificationRow>(
    `UPDATE donation_notifications
        SET state = 'sending', attempts = attempts + 1, claimed_at = now()
      WHERE capture_id = $1
        AND attempts < $2
        AND (state IN ('pending', 'failed')
             OR (state = 'sending' AND claimed_at < now() - ($3 || ' seconds')::interval))
      RETURNING capture_id, order_id, amount_minor, currency, captured_at, attempts`,
    [captureId, MAX_NOTIFY_ATTEMPTS, String(NOTIFY_CLAIM_TIMEOUT_SECONDS)],
  );
  return rows[0] ? { ...rows[0], amount_minor: Number(rows[0].amount_minor), attempts: Number(rows[0].attempts) } : null;
}

export async function markNotificationSent(db: Db, captureId: string) {
  await db.query(
    `UPDATE donation_notifications SET state = 'sent', sent_at = now(), last_error = NULL WHERE capture_id = $1`,
    [captureId],
  );
}

export async function markNotificationFailed(db: Db, captureId: string, error: string) {
  await db.query(
    `UPDATE donation_notifications
        SET state = CASE WHEN attempts >= $3 THEN 'abandoned' ELSE 'failed' END, last_error = $2
      WHERE capture_id = $1`,
    [captureId, error.slice(0, 500), MAX_NOTIFY_ATTEMPTS],
  );
}

export async function getNotificationState(db: Db, captureId: string): Promise<string | null> {
  const rows = await db.query<{ state: string }>(`SELECT state FROM donation_notifications WHERE capture_id = $1`, [captureId]);
  return rows[0]?.state ?? null;
}

/** Records a webhook delivery. Returns false when this event ID was already fully processed. */
export async function recordWebhookEvent(db: Db, eventId: string, eventType: string, orderId: string | null): Promise<boolean> {
  await db.query(
    `INSERT INTO paypal_webhook_events (event_id, event_type, order_id) VALUES ($1, $2, $3)
     ON CONFLICT (event_id) DO NOTHING`,
    [eventId, eventType, orderId],
  );
  const rows = await db.query<{ processed_at: string | null }>(
    `SELECT processed_at FROM paypal_webhook_events WHERE event_id = $1`,
    [eventId],
  );
  return !rows[0]?.processed_at;
}

export async function finishWebhookEvent(db: Db, eventId: string, outcome: string) {
  await db.query(`UPDATE paypal_webhook_events SET processed_at = now(), outcome = $2 WHERE event_id = $1`, [eventId, outcome]);
}
