/**
 * Send a message from the app to a shop in a request's thread.
 * Posts to Telegram as a reply to the original request message (or the
 * last outgoing message) and saves a direction "out" row.
 */
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { messages, requestShops, shops } from "@/db/schema";
import { jsonError, readJson, requireName } from "@/lib/api";
import { safeTelegramError, sendMessage } from "@/lib/telegram";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const { id } = await params;
  const requestId = Number(id);
  if (!Number.isInteger(requestId)) return jsonError("Invalid id.");

  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");
  const text = requireName(body.text);
  if (!text) return jsonError("Message text is required.");
  const shopId = Number(body.shopId);
  if (!Number.isInteger(shopId)) return jsonError("shopId is required.");

  const shop = (
    await db.select().from(shops).where(eq(shops.id, shopId))
  )[0];
  if (!shop) return jsonError("Shop not found.", 404);
  if (shop.telegramChatId === null) {
    return jsonError("Shop is not connected.", 400);
  }

  const link = (
    await db
      .select({
        id: requestShops.id,
        telegramMessageId: requestShops.telegramMessageId,
      })
      .from(requestShops)
      .where(
        and(
          eq(requestShops.requestId, requestId),
          eq(requestShops.shopId, shopId),
        ),
      )
  )[0];
  if (!link) {
    return jsonError("This shop was not sent this request.", 404);
  }

  // Reply to the original request message; fall back to the newest
  // outgoing message in the thread so the reply stays in context.
  let replyTo = link.telegramMessageId ?? undefined;
  if (replyTo === undefined) {
    const lastOut = (
      await db
        .select({ telegramMessageId: messages.telegramMessageId })
        .from(messages)
        .where(
          and(
            eq(messages.requestId, requestId),
            eq(messages.shopId, shopId),
            eq(messages.direction, "out"),
          ),
        )
        .orderBy(desc(messages.id))
    )[0];
    replyTo = lastOut?.telegramMessageId ?? undefined;
  }

  let sentMessageId: number | null = null;
  try {
    const sent = await sendMessage(shop.telegramChatId, text, {
      replyToMessageId: replyTo,
    });
    sentMessageId = sent.message_id;
  } catch (e) {
    return Response.json(
      { error: safeTelegramError(e) },
      { status: 502 },
    );
  }

  const inserted = await db
    .insert(messages)
    .values({
      requestId,
      shopId,
      direction: "out",
      text,
      telegramMessageId: sentMessageId,
    })
    .returning({ id: messages.id });

  return Response.json({ messageId: inserted[0].id }, { status: 201 });
}
