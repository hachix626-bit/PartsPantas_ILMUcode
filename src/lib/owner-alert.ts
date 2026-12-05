/**
 * Owner alerts — sent to the owner's Telegram chat when shops reply or
 * orders are placed. The owner chat id comes from the settings table
 * (set at runtime when the owner presses Start); when it isn't set yet,
 * alerts are logged instead so nothing is lost during setup.
 */
import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { settings } from "@/db/schema";
import { formatPrice, renderTemplate } from "@/lib/templates";
import { getTemplateBody } from "@/lib/template-resolver";
import { sendMessage, safeTelegramError } from "@/lib/telegram";

async function ownerChatId(db: Db): Promise<number | null> {
  const row = (
    await db
      .select({ value: settings.value })
      .from(settings)
      .where(eq(settings.key, "owner_chat_id"))
  )[0];
  const value = row?.value;
  return value ? Number(value) : null;
}

type RequestBrief = {
  requestId: number;
  makeName: string;
  modelName: string;
  year: number;
  partText: string | null;
};

/** Send the owner_quote template (falls back to a log line). */
export async function alertOwnerQuote(
  db: Db,
  brief: RequestBrief,
  shopName: string,
  priceSen: number,
  replyText: string,
  linkUrl: string | null,
): Promise<void> {
  const body = await getTemplateBody(db, "owner_quote");
  const text = renderTemplate(body, {
    shop: shopName,
    price: formatPrice(priceSen),
    car: brief.makeName.toLowerCase(),
    model: brief.modelName.toLowerCase(),
    year: String(brief.year),
    part: (brief.partText ?? "").toLowerCase(),
    reply: replyText,
    link: linkUrl,
  });
  await deliver(db, text);
  console.log(`[owner-alert] quote: request=${brief.requestId} shop=${shopName} price=${priceSen} sen`);
}

/** Send the owner_no_stock template (falls back to a log line). */
export async function alertOwnerNoStock(
  db: Db,
  brief: RequestBrief,
  shopName: string,
  linkUrl: string | null,
): Promise<void> {
  const body = await getTemplateBody(db, "owner_no_stock");
  const text = renderTemplate(body, {
    shop: shopName,
    car: brief.makeName.toLowerCase(),
    model: brief.modelName.toLowerCase(),
    year: String(brief.year),
    part: (brief.partText ?? "").toLowerCase(),
    link: linkUrl,
  });
  await deliver(db, text);
  console.log(`[owner-alert] no_stock: request=${brief.requestId} shop=${shopName}`);
}

/** Send the owner_order template (falls back to a log line). */
export async function alertOwnerOrder(
  db: Db,
  brief: RequestBrief,
  shopName: string,
  priceSen: number,
  pickup: string | null,
  linkUrl: string | null,
): Promise<void> {
  const body = await getTemplateBody(db, "owner_order");
  const text = renderTemplate(body, {
    shop: shopName,
    price: formatPrice(priceSen),
    car: brief.makeName.toLowerCase(),
    model: brief.modelName.toLowerCase(),
    year: String(brief.year),
    part: (brief.partText ?? "").toLowerCase(),
    pickup,
    link: linkUrl,
  });
  await deliver(db, text);
  console.log(
    `[owner-alert] order: request=${brief.requestId} shop=${shopName} price=${priceSen} sen pickup=${pickup ?? "—"}`,
  );
}

async function deliver(db: Db, text: string): Promise<void> {
  const chatId = await ownerChatId(db);
  if (chatId === null) {
    // Owner not connected yet — the log lines above preserve the alert.
    return;
  }
  try {
    await sendMessage(chatId, text);
  } catch (e) {
    console.error("[owner-alert] send failed:", safeTelegramError(e));
  }
}

/** Compute the request link shown in alerts, empty when APP_URL is unset. */
export function requestLink(appUrl: string | undefined, requestId: number): string | null {
  return appUrl ? `${appUrl.replace(/\/+$/, "")}/requests/${requestId}` : null;
}
