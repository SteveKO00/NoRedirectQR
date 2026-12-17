import "server-only";
import { neon } from "@neondatabase/serverless";
import type { Db } from "./store";

const cache = new Map<string, Db>();

/**
 * PostgreSQL over Neon's HTTP driver (works in Vercel Functions without connection pooling).
 * DATABASE_URL must point to a Neon database (the HTTP protocol is Neon-specific).
 */
export function getDb(databaseUrl: string): Db {
  let db = cache.get(databaseUrl);
  if (!db) {
    const sql = neon(databaseUrl);
    db = {
      async query<T>(text: string, params: unknown[] = []) {
        return (await sql.query(text, params)) as T[];
      },
    };
    cache.set(databaseUrl, db);
  }
  return db;
}
