/**
 * Clean seed endpoint for the /database page. Wipes all catalog and
 * transactional data, resets autoincrement counters, and re-seeds.
 * Templates and settings are re-inserted at defaults.
 */
import { createClient } from "@libsql/client";
import { db } from "@/db";
import { cleanSeed } from "@/db/seed-data";
import { jsonError, readJson } from "@/lib/api";

const TABLE_NAMES = [
  "messages",
  "quotes",
  "request_shops",
  "requests",
  "shops",
  "shop_categories",
  "parts",
  "car_models",
  "car_makes",
  "categories",
  "message_templates",
  "settings",
] as const;

function dbClient() {
  return createClient({
    url: process.env.DATABASE_URL ?? "file:./data/app.db",
    authToken: process.env.DATABASE_AUTH_TOKEN,
  });
}

export async function GET() {
  const client = dbClient();
  const counts: Record<string, number> = {};
  for (const table of TABLE_NAMES) {
    const result = await client.execute(`SELECT COUNT(*) as n FROM ${table}`);
    counts[table] = Number(result.rows[0].n);
  }
  client.close();
  return Response.json({ counts });
}

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");
  if (body.confirm !== "RESET") {
    return jsonError('Type RESET to confirm the clean seed.', 400);
  }

  try {
    await cleanSeed();
  } catch (e) {
    console.error("[db-reset] failed:", e instanceof Error ? e.message : e);
    return Response.json({ error: "Clean seed failed." }, { status: 500 });
  }

  return Response.json({ ok: true });
}
