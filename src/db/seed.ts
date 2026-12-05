/**
 * Seed the database with fake sample data.
 *
 * Safe to re-run: adds only missing rows, matching by natural key.
 * With `--clean`: wipes catalog/transactional data first (templates and
 * settings are re-inserted at defaults), then re-seeds.
 *
 * The logic lives in ./seed-data so the /database page and scripts share it.
 */
import { cleanSeed, runSeed } from "./seed-data";

async function main() {
  const cleanRequested = process.argv.slice(2).includes("--clean");
  if (cleanRequested) {
    console.log("Cleaning existing data (templates and settings are reset)...");
    await cleanSeed();
  } else {
    await runSeed();
  }
  console.log("Seed complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
