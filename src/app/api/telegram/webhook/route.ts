/**
 * Webhook management for the /telegram page. Reads live state from
 * Telegram (getMe, getWebhookInfo); the actions call Telegram accordingly.
 * Never returns env values, only which ones are set.
 */
import {
  deleteWebhook,
  getMe,
  getWebhookInfo,
  safeTelegramError,
  setWebhook,
} from "@/lib/telegram";

function envStatus() {
  return {
    botToken: !!process.env.TELEGRAM_BOT_TOKEN,
    botUsername: !!process.env.TELEGRAM_BOT_USERNAME,
    webhookSecret: !!process.env.TELEGRAM_WEBHOOK_SECRET,
    appUrl: !!process.env.APP_URL,
  };
}

function expectedWebhookUrl() {
  const appUrl = process.env.APP_URL;
  return appUrl ? `${appUrl.replace(/\/+$/, "")}/api/telegram` : null;
}

export async function GET() {
  const hasToken = !!process.env.TELEGRAM_BOT_TOKEN;
  const status: Record<string, unknown> = {
    env: envStatus(),
    expectedWebhookUrl: expectedWebhookUrl(),
  };

  if (hasToken) {
    try {
      status.bot = await getMe();
    } catch (e) {
      status.botError = safeTelegramError(e);
    }
    try {
      status.webhook = await getWebhookInfo();
    } catch (e) {
      status.webhookError = safeTelegramError(e);
    }
  }

  return Response.json(status);
}

export async function POST(request: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!token || !secret) {
    return Response.json(
      { error: "TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET must be set." },
      { status: 400 },
    );
  }

  let body: { action?: unknown };
  try {
    body = (await request.json()) as { action?: unknown };
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    switch (body.action) {
      case "set": {
        const url = expectedWebhookUrl();
        if (!url) {
          return Response.json(
            { error: "APP_URL must be set to compute the webhook URL." },
            { status: 400 },
          );
        }
        await setWebhook(url, secret);
        break;
      }
      case "reset": {
        // Drop the webhook then set it again (clears pending updates queue
        // state and re-registers).
        await deleteWebhook();
        const url = expectedWebhookUrl();
        if (url) {
          await setWebhook(url, secret);
        }
        break;
      }
      case "remove": {
        await deleteWebhook();
        break;
      }
      default:
        return Response.json(
          { error: "Unknown action. Use set, reset or remove." },
          { status: 400 },
        );
    }
  } catch (e) {
    return Response.json(
      { error: safeTelegramError(e) },
      { status: 502 },
    );
  }

  return Response.json({ ok: true });
}
