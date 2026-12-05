import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

declare global {
  var __partspantasDb: Db | undefined;
}

export type Db = ReturnType<typeof drizzle<typeof schema>>;

/** Server-side database handle. Only use in server code (API routes, etc). */
export const db: Db = createDb();

export function createDb(url?: string, authToken?: string): Db {
  const client: Client = createClient({
    url: url || process.env.DATABASE_URL || "file:./data/app.db",
    authToken: authToken || process.env.DATABASE_AUTH_TOKEN || undefined,
  });
  return drizzle(client, { schema });
}

/**
 * Returns a shared database connection. Reuses the existing one in dev to
 * avoid exhausting connections across hot reloads.
 */
export function getDb(): Db {
  if (!globalThis.__partspantasDb) {
    globalThis.__partspantasDb = createDb();
  }
  return globalThis.__partspantasDb;
}

export { schema };