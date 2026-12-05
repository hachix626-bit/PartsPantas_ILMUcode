/**
 * Owner alerts. Sent to the owner's Telegram chat when shops reply or
 * orders are placed, gated by the alert_* toggles in the settings table.
 * alertOwner never throws: failures are logged and the caller continues.
 */
import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { settings } from "@/db/schema";
import { renderTemplateFromDb } from "@/lib/template-resolver";
import { sendMessage, safeTelegramError } from "@/lib/telegram";

export type OwnerAlertKind = "shop_reply" | "order";

type OwnerTemplateKey =
  | "owner_quote"
  | "owner_reply"
  | "owner_no_stock"
  | "owner_order"
  | "owner_connected";

async function getSetting(db: Db, key: string): Promise<string | null> {
  const row = (
    await db
      .select({ value: settings.value })
      .from(settings)
      .where(eq(settings.key, key))
  )[0];
  return row?.value ?? null;
}

/** Compute the request link for alerts; null when APP_URL is unset. */
export function requestLink(
  appUrl: string | undefined,
  requestId: number,
): string | null {
  return appUrl ? `${appUrl.replace(/\/+$/, "")}/requests/${requestId}` : null;
}

/**
 * Send an owner alert if the owner is connected and the alert kind is
 * switched on. Never throws — errors are logged and the caller continues.
 */
export async function alertOwner(
  db: Db,
  kind: OwnerAlertKind,
  templateKey: OwnerTemplateKey,
  vars: Record<string, string | null | undefined>,
  force = false,
): Promise<void> {
  try {
    if (!force) {
      if (kind === "shop_reply") {
        const toggle = await getSetting(db, "alert_shop_reply");
        if (toggle === "0") return;
      } else {
        const toggle = await getSetting(db, "alert_order");
        if (toggle === "0") return;
      }
    }

    const chatIdValue = await getSetting(db, "owner_chat_id");
    if (!chatIdValue) {
      // Owner not connected yet; log which alert was dropped (not its
      // contents — shop replies can contain contact details).
      console.log(`[owner-alert] (owner not connected) dropped ${templateKey}`);
      return;
    }

    const text = await renderTemplateFromDb(db, templateKey, vars);
    await sendMessage(Number(chatIdValue), text);
  } catch (e) {
    console.error("[owner-alert] send failed:", safeTelegramError(e));
  }
}

/**
 * Handle `/start owner_<code>`: when the code matches the saved one-time
 * owner_link_code, connect the owner and clear the code. Returns the
 * owner's display name when connected, or null when the code is wrong.
 */
export async function connectOwner(
  db: Db,
  code: string,
  chatId: number,
  senderName: string | null,
): Promise<string | null> {
  const saved = await getSetting(db, "owner_link_code");
  if (!saved || saved !== code) return null;

  const ownerName = senderName?.trim() || "Owner";
  const upsert = async (key: string, value: string) => {
    const existing = await db
      .select({ key: settings.key })
      .from(settings)
      .where(eq(settings.key, key));
    if (existing.length > 0) {
      await db.update(settings).set({ value }).where(eq(settings.key, key));
    } else {
      await db.insert(settings).values({ key, value });
    }
  };
  await upsert("owner_chat_id", String(chatId));
  await upsert("owner_name", ownerName);
  await upsert("owner_link_code", "");
  return ownerName;
}
