/**
 * Owner alert configuration for the /telegram page: connection status,
 * alert toggles, one-time link creation and a test alert.
 */
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { jsonError, readJson } from "@/lib/api";
import { alertOwner } from "@/lib/owner-alert";
import { safeTelegramError } from "@/lib/telegram";

async function getSetting(key: string): Promise<string | null> {
  const row = (
    await db
      .select({ value: settings.value })
      .from(settings)
      .where(eq(settings.key, key))
  )[0];
  return row?.value ?? null;
}

async function getSettings() {
  return {
    ownerChatId: await getSetting("owner_chat_id"),
    ownerName: await getSetting("owner_name"),
    ownerLinkCode: await getSetting("owner_link_code"),
    alertShopReply: (await getSetting("alert_shop_reply")) !== "0",
    alertOrder: (await getSetting("alert_order")) !== "0",
  };
}

async function setSetting(key: string, value: string) {
  const existing = await db
    .select({ key: settings.key })
    .from(settings)
    .where(eq(settings.key, key));
  if (existing.length > 0) {
    await db.update(settings).set({ value }).where(eq(settings.key, key));
  } else {
    await db.insert(settings).values({ key, value });
  }
}

export async function GET() {
  const s = await getSettings();
  const botUsername = process.env.TELEGRAM_BOT_USERNAME || null;
  const link =
    s.ownerLinkCode && botUsername
      ? `https://t.me/${botUsername}?start=owner_${s.ownerLinkCode}`
      : null;
  return Response.json({
    connected: !!s.ownerChatId,
    ownerName: s.ownerName,
    alertShopReply: s.alertShopReply,
    alertOrder: s.alertOrder,
    pendingLink: link,
    botUsername,
  });
}

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");

  try {
    switch (body.action) {
      case "create_link": {
        const code = randomBytes(6).toString("hex");
        await setSetting("owner_link_code", code);
        break;
      }
      case "toggle": {
        if (body.setting === "alert_shop_reply" || body.setting === "alert_order") {
          await setSetting(body.setting, body.enabled ? "1" : "0");
        } else {
          return jsonError("Unknown toggle setting.");
        }
        break;
      }
      case "save_phone": {
        if (typeof body.phone !== "string") {
          return jsonError("phone must be a string.");
        }
        await setSetting("owner_phone", body.phone.trim());
        break;
      }
      case "test_alert": {
        const s = await getSettings();
        if (!s.ownerChatId) {
          return jsonError("Owner is not connected yet.", 400);
        }
        // A test alert reuses the owner_connected template.
        await alertOwner(
          db,
          "order",
          "owner_connected",
          { owner: s.ownerName ?? "" },
          true,
        );
        break;
      }
      default:
        return jsonError("Unknown action.");
    }
  } catch (e) {
    return Response.json({ error: safeTelegramError(e) }, { status: 502 });
  }

  return Response.json({ ok: true });
}
