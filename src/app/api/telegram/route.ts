/**
 * Telegram webhook. Authenticated by the X-Telegram-Bot-Api-Secret-Token
 * header (setWebhook registers the same secret). Always answers 200 for
 * valid calls — Telegram retries non-2xx responses, so handler failures
 * are logged instead of returned.
 */
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { requestShops, shops } from "@/db/schema";
import { answerCallbackQuery, safeTelegramError, sendTemplate } from "@/lib/telegram";

type TelegramUpdate = {
  update_id: number;
  message?: {
    message_id: number;
    chat: { id: number };
    text?: string;
  };
  callback_query?: {
    id: string;
    data?: string;
    message?: { message_id: number; chat: { id: number } };
  };
};

export async function POST(request: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (
    !secret ||
    request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== secret
  ) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    // Malformed payload: acknowledge without processing.
    return Response.json({ ok: true });
  }

  try {
    await handleUpdate(update);
  } catch (e) {
    console.error("[telegram] update handling failed:", safeTelegramError(e));
  }

  return Response.json({ ok: true });
}

async function handleUpdate(update: TelegramUpdate) {
  if (update.callback_query) {
    await handleCallbackQuery(update.callback_query);
    return;
  }
  if (update.message?.text) {
    await handleMessage(update.message as NonNullable<TelegramUpdate["message"]> & { text: string });
  }
}

async function handleMessage(
  message: NonNullable<TelegramUpdate["message"]> & { text: string },
) {
  const text = message.text.trim();
  const chatId = message.chat.id;

  // /start <code> — shop connect flow
  if (text.startsWith("/start")) {
    const code = text.split(/\s+/)[1];
    if (code) {
      const shop = (
        await db.select().from(shops).where(eq(shops.joinCode, code))
      )[0];
      if (shop) {
        await db
          .update(shops)
          .set({ telegramChatId: chatId })
          .where(eq(shops.id, shop.id));
        await sendTemplate(db, chatId, "shop_joined", { shop: shop.name });
        return;
      }
      await sendTemplate(db, chatId, "invalid_join", {});
      return;
    }
    // Bare /start from an unknown chat falls through to the not-partner
    // reply; a known shop just gets nothing new to show.
    const knownShop = (
      await db.select().from(shops).where(eq(shops.telegramChatId, chatId))
    )[0];
    if (!knownShop) {
      await sendTemplate(db, chatId, "not_partner", {});
    }
    return;
  }

  // Any other message from a chat that is not a connected shop
  const knownShop = (
    await db.select().from(shops).where(eq(shops.telegramChatId, chatId))
  )[0];
  if (!knownShop) {
    await sendTemplate(db, chatId, "not_partner", {});
  }
}

async function handleCallbackQuery(
  query: NonNullable<TelegramUpdate["callback_query"]>,
) {
  const data = query.data ?? "";
  const match = /^nostock:(\d+)$/.exec(data);
  if (!match) {
    await answerCallbackQuery(query.id);
    return;
  }
  const requestShopId = Number(match[1]);
  const chatId = query.message?.chat.id;

  const row = (
    await db
      .select({
        id: requestShops.id,
        shopName: shops.name,
        telegramChatId: shops.telegramChatId,
      })
      .from(requestShops)
      .innerJoin(shops, eq(requestShops.shopId, shops.id))
      .where(eq(requestShops.id, requestShopId))
  )[0];

  if (row) {
    await db
      .update(requestShops)
      .set({ status: "no_stock" })
      .where(eq(requestShops.id, requestShopId));
    if (chatId !== undefined) {
      await sendTemplate(db, chatId, "no_stock_thanks", {});
    } else if (row.telegramChatId !== null) {
      await sendTemplate(db, row.telegramChatId, "no_stock_thanks", {});
    }
  }

  await answerCallbackQuery(query.id);
}
