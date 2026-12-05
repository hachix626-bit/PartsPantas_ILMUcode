/**
 * Register the Telegram webhook: calls setWebhook with APP_URL + "/api/telegram"
 * and TELEGRAM_WEBHOOK_SECRET. Run with `npm run set-webhook`.
 */
import "dotenv/config";
import { safeTelegramError, setWebhook } from "../src/lib/telegram";

async function main() {
  const appUrl = process.env.APP_URL;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const botToken = process.env.TELEGRAM_BOT_TOKEN;

  if (!appUrl) {
    console.error("APP_URL is not set in .env");
    process.exit(1);
  }
  if (!secret) {
    console.error("TELEGRAM_WEBHOOK_SECRET is not set in .env");
    process.exit(1);
  }
  if (!botToken) {
    console.error("TELEGRAM_BOT_TOKEN is not set in .env");
    process.exit(1);
  }

  const url = `${appUrl.replace(/\/+$/, "")}/api/telegram`;
  try {
    await setWebhook(url, secret);
    console.log(`Webhook set to ${url}`);
  } catch (e) {
    console.error("Failed to set webhook:", safeTelegramError(e));
    process.exit(1);
  }
}

main();
