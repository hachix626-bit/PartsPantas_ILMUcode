import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

// Placeholder — reset logic will be implemented with the data model.
const args = process.argv.slice(2);
const skipConfirm = args.includes("--yes");

if (!skipConfirm) {
  const rl = createInterface({ input: stdin, output: stdout });
  const answer = await rl.question('Type "RESET" to confirm database reset: ');
  rl.close();
  if (answer !== "RESET") {
    console.error("Aborted: confirmation did not match.");
    process.exit(1);
  }
}

console.log("db:reset: not implemented yet");
