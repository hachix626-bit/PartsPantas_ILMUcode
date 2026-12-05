/**
 * db:reset — wipe all data and re-seed (clean seed).
 * Asks the user to type RESET unless --yes is passed.
 */
import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { cleanSeed } from "../src/db/seed-data";

async function main() {
  const skipConfirm = process.argv.slice(2).includes("--yes");

  if (!skipConfirm) {
    const rl = createInterface({ input: stdin, output: stdout });
    const answer = await rl.question(
      "This wipes ALL data (except templates/settings which reset to defaults) and re-seeds.\nType RESET to confirm: ",
    );
    rl.close();
    if (answer !== "RESET") {
      console.error("Aborted: confirmation did not match.");
      process.exit(1);
    }
  }

  await cleanSeed();
  console.log("Database reset complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error("db:reset failed:", err);
  process.exit(1);
});
