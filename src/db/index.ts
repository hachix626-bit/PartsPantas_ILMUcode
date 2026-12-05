import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

declare global {
  // eslint-disable-next-line no-var
  var __partspantasDb: Db | undefined;
}

export type Db = ReturnType<typeof drizzle<typeof schema>>;

export function createDb(url?: string, authToken?: string): Db {
  const client: Client = createClient({
    url: url ?? process.env.DATABASE_URL ?? "file:./data/app.db",
    authToken: authToken ?? process.env.DATABASE_AUTH_TOKEN,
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
