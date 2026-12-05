/**
 * Seed the database with fake sample data (additive, safe to re-run).
 * Use `npm run seed -- --clean` for a full wipe + re-seed.
 */
import "dotenv/config";
import { runSeed } from "../src/db/seed-data";

async function main() {
  await runSeed();
  console.log("Seed complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
