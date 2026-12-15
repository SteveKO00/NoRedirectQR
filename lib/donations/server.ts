import "server-only";
import { readDonationConfig } from "./config";
import { getDb } from "./db";
import type { Deps } from "./process";

/** Returns dependencies when verified donations are fully configured, otherwise null. */
export function donationDeps(): Deps | null {
  const result = readDonationConfig();
  if (!result.enabled) return null;
  return { cfg: result.config, db: getDb(result.config.databaseUrl), fetch };
}

export const NO_STORE = { "Cache-Control": "no-store" };

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: NO_STORE });
}

export function disabled() {
  return json({ error: "donations_disabled" }, 503);
}

/** Rejects cross-site browser requests to the JSON endpoints. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(req.url).host;
  } catch {
    return false;
  }
}
