/**
 * Telegram webhook. Authenticated by the X-Telegram-Bot-Api-Secret-Token
 * header (setWebhook registers the same secret). Always answers 200 for
 * valid calls — Telegram retries non-2xx responses, so handler failures
 * are logged instead of returned.
 */
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  messages,
  quotes,
  requestShops,
  requests,
  shops,
} from "@/db/schema";
import {
  answerCallbackQuery,
  safeTelegramError,
  sendTemplate,
} from "@/lib/telegram";
import { parsePriceSen } from "@/lib/price";
import { alertOwner, connectOwner, requestLink } from "@/lib/owner-alert";

type TelegramUpdate = {
  update_id: number;
  message?: {
    message_id: number;
    chat: { id: number };
    text?: string;
    from?: { first_name?: string; last_name?: string; username?: string };
    reply_to_message?: { message_id: number };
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
    await handleMessage(
      update.message as NonNullable<TelegramUpdate["message"]> & {
        text: string;
      },
    );
  }
}

async function handleMessage(
  message: NonNullable<TelegramUpdate["message"]> & { text: string },
) {
  const text = message.text.trim();
  const chatId = message.chat.id;

  // /start <code> — shop connect flow, and /start owner_<code> for the owner
  if (text.startsWith("/start")) {
    const arg = text.split(/\s+/)[1];
    if (arg) {
      // Owner connect: /start owner_<code>
      if (arg.startsWith("owner_")) {
        const senderName = message.from
          ? [message.from.first_name, message.from.last_name]
              .filter(Boolean)
              .join(" ")
          : null;
        const ownerName = await connectOwner(
          db,
          arg.slice("owner_".length),
          chatId,
          senderName,
        );
        if (ownerName) {
          await sendTemplate(db, chatId, "owner_connected", {
            owner: ownerName,
          });
        } else {
          await sendTemplate(db, chatId, "invalid_join", {});
        }
        return;
      }

      const shop = (
        await db.select().from(shops).where(eq(shops.joinCode, arg))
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

  const shop = (
    await db.select().from(shops).where(eq(shops.telegramChatId, chatId))
  )[0];
  if (!shop) {
    await sendTemplate(db, chatId, "not_partner", {});
    return;
  }

  await handleShopReply(shop.id, shop.name, chatId, message, text);
}

/**
 * A text message from a connected shop: match it to a request, store it,
 * and extract a price into a quote when present.
 */
async function handleShopReply(
  shopId: number,
  shopName: string,
  chatId: number,
  message: { message_id: number; reply_to_message?: { message_id: number } },
  text: string,
) {
  const requestId = await matchRequest(shopId, message);

  if (requestId === null) {
    await sendTemplate(db, chatId, "unmatched_reply", {});
    return;
  }

  // Save the incoming message in the thread
  await db.insert(messages).values({
    requestId,
    shopId,
    direction: "in",
    text,
    telegramMessageId: message.message_id,
  });

  // Resolve request brief for alerts
  const requestRow = (
    await db.select().from(requests).where(eq(requests.id, requestId))
  )[0];
  const link = requestLink(process.env.APP_URL, requestId);

  // Extract a price; when found, record the quote and update the status
  const priceSen = parsePriceSen(text);
  if (priceSen !== null) {
    await db.insert(quotes).values({
      requestId,
      shopId,
      priceSen,
      rawText: text,
    });
    const linkRow = (
      await db
        .select({ id: requestShops.id })
        .from(requestShops)
        .where(
          and(eq(requestShops.requestId, requestId), eq(requestShops.shopId, shopId)),
        )
    )[0];
    if (linkRow) {
      await db
        .update(requestShops)
        .set({ status: "quoted", submittedAt: new Date() })
        .where(eq(requestShops.id, linkRow.id));
    }
    await alertOwner(db, "shop_reply", "owner_quote", {
      shop: shopName,
      price: `RM ${(priceSen / 100).toFixed(2)}`,
      car: requestRow?.makeName.toLowerCase(),
      model: requestRow?.modelName.toLowerCase(),
      year: String(requestRow?.year ?? ""),
      part: (requestRow?.partText ?? "").toLowerCase(),
      reply: text,
      link,
    });
  } else {
    // Shop replied without a price — still alert the owner.
    await alertOwner(db, "shop_reply", "owner_reply", {
      shop: shopName,
      car: requestRow?.makeName.toLowerCase(),
      model: requestRow?.modelName.toLowerCase(),
      year: String(requestRow?.year ?? ""),
      part: (requestRow?.partText ?? "").toLowerCase(),
      reply: text,
      link,
    });
  }
}

/**
 * Find the request a shop reply belongs to:
 * 1. Telegram Reply → match the replied-to message id against this shop's
 *    request_shops.telegram_message_id, then against outgoing messages in
 *    the shop's threads.
 * 2. No Reply → the shop's most recent open request.
 * 3. Otherwise null (caller sends the "unmatched reply" template).
 */
async function matchRequest(
  shopId: number,
  message: { reply_to_message?: { message_id: number } },
): Promise<number | null> {
  const repliedTo = message.reply_to_message?.message_id;
  if (repliedTo !== undefined) {
    // Match against the original broadcast message
    const direct = (
      await db
        .select({ requestId: requestShops.requestId })
        .from(requestShops)
        .where(
          and(
            eq(requestShops.shopId, shopId),
            eq(requestShops.telegramMessageId, repliedTo),
          ),
        )
    )[0];
    if (direct) return direct.requestId;

    // Match against an outgoing message in this shop's thread
    const viaThread = (
      await db
        .select({ requestId: messages.requestId })
        .from(messages)
        .where(
          and(
            eq(messages.shopId, shopId),
            eq(messages.direction, "out"),
            eq(messages.telegramMessageId, repliedTo),
          ),
        )
    )[0];
    if (viaThread) return viaThread.requestId;
  }

  // No reply context (or it didn't match): most recent open request
  // this shop was sent.
  const recent = (
    await db
      .select({ requestId: requestShops.requestId })
      .from(requestShops)
      .innerJoin(requests, eq(requestShops.requestId, requests.id))
      .where(
        and(
          eq(requestShops.shopId, shopId),
          eq(requests.status, "open"),
        ),
      )
      .orderBy(desc(requests.createdAt), desc(requestShops.id))
  )[0];
  return recent?.requestId ?? null;
}

/**
 * "Tiada stok / No stock" inline button pressed by a shop.
 */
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

