/**
 * Clean seed test: wipeAll followed by seed leaves the expected row
 * counts, templates and settings survive a clean seed's "keep" rule is
 * handled at the caller level (seed-data keeps them by re-inserting).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@libsql/client";
import { cleanSeed, runSeed, wipeAll } from "../src/db/seed-data";

const client = createClient({
  url: process.env.DATABASE_URL ?? "file:./data/app.db",
});

const EXPECTED_AFTER_SEED: Record<string, number> = {
  messages: 0,
  quotes: 0,
  request_shops: 0,
  requests: 0,
  shops: 4,
  shop_categories: 10,
  parts: 20,
  car_models: 15,
  car_makes: 5,
  categories: 5,
  message_templates: 14,
  settings: 5,
};

async function countAll(): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const table of Object.keys(EXPECTED_AFTER_SEED)) {
    const r = await client.execute(`SELECT COUNT(*) as n FROM ${table}`);
    counts[table] = Number(r.rows[0].n);
  }
  return counts;
}

test("wipeAll empties all tables", async () => {
  await runSeed(); // ensure there is something to wipe
  await wipeAll();
  const counts = await countAll();
  for (const [table, count] of Object.entries(counts)) {
    assert.equal(count, 0, `${table} should be empty after wipeAll`);
  }
});

test("wipeAll resets autoincrement counters", async () => {
  // Insert a category, delete it, wipe, insert again: id must restart at 1.
  await client.execute("INSERT INTO categories (name) VALUES ('__wipe_test')");
  await client.execute("DELETE FROM categories");
  await wipeAll();
  const r = await client.execute(
    "INSERT INTO categories (name) VALUES ('__wipe_test2') RETURNING id",
  );
  assert.equal(Number(r.rows[0].id), 1, "autoincrement counter must reset");
  await client.execute("DELETE FROM categories WHERE name='__wipe_test2'");
});

test("clean seed leaves the expected row counts", async () => {
  // Add junk data first so we know the wipe really happened.
  await client.execute(
    "INSERT INTO categories (name) VALUES ('__junk_category')",
  );
  await client.execute(
    "INSERT INTO shops (name, join_code) VALUES ('__junk_shop', 'ffff0000ffff')",
  );

  await cleanSeed();
  const counts = await countAll();
  for (const [table, expected] of Object.entries(EXPECTED_AFTER_SEED)) {
    assert.equal(counts[table], expected, `${table} count after clean seed`);
  }
});

test("clean seed is idempotent (running twice keeps the same counts)", async () => {
  await cleanSeed();
  await cleanSeed();
  const counts = await countAll();
  for (const [table, expected] of Object.entries(EXPECTED_AFTER_SEED)) {
    assert.equal(counts[table], expected, `${table} count after double seed`);
  }
});

test("plain runSeed is additive (adds only missing rows)", async () => {
  await cleanSeed();
  await runSeed();
  const counts = await countAll();
  for (const [table, expected] of Object.entries(EXPECTED_AFTER_SEED)) {
    assert.equal(counts[table], expected, `${table} unchanged by extra seed`);
  }
});

test("templates and settings use spec defaults after clean seed", async () => {
  await cleanSeed();
  const tpl = await client.execute(
    "SELECT body FROM message_templates WHERE key='no_stock_thanks'",
  );
  assert.equal(tpl.rows[0].body, "Noted, terima kasih.");
  const st = await client.execute(
    "SELECT value FROM settings WHERE key='alert_shop_reply'",
  );
  assert.equal(st.rows[0].value, "1");
});
