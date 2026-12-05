/**
 * Place an order: choose a quote, mark the request ordered, notify the
 * shop and the owner. Shop notification is best effort; the order itself
 * is already committed when sending runs.
 */
import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import {
  messages,
  quotes,
  requestShops,
  requests,
  shops,
} from "@/db/schema";
import { jsonError, readJson } from "@/lib/api";
import { alertOwner, requestLink } from "@/lib/owner-alert";
import { renderTemplateFromDb } from "@/lib/template-resolver";
import { formatPickup } from "@/lib/templates";
import { safeTelegramError, sendMessage } from "@/lib/telegram";

type Params = { params: Promise<{ id: string }> };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function POST(request: Request, { params }: Params) {

  const { id } = await params;
  const requestId = Number(id);
  if (!Number.isInteger(requestId)) return jsonError("Invalid id.");

  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");

  const quoteId = Number(body.quoteId);
  if (!Number.isInteger(quoteId)) return jsonError("quoteId is required.");

  // Optional pickup date/time with format validation
  let pickupDate: string | null = null;
  let pickupTime: string | null = null;
  if (body.pickupDate !== undefined && body.pickupDate !== null && body.pickupDate !== "") {
    if (typeof body.pickupDate !== "string" || !DATE_RE.test(body.pickupDate)) {
      return jsonError('pickupDate must be in YYYY-MM-DD format.', 400);
    }
    pickupDate = body.pickupDate;
  }
  if (body.pickupTime !== undefined && body.pickupTime !== null && body.pickupTime !== "") {
    if (typeof body.pickupTime !== "string" || !TIME_RE.test(body.pickupTime)) {
      return jsonError('pickupTime must be in HH:MM format.', 400);
    }
    pickupTime = body.pickupTime;
  }

  const requestRow = (
    await db.select().from(requests).where(eq(requests.id, requestId))
  )[0];
  if (!requestRow) return jsonError("Request not found.", 404);
  if (requestRow.status !== "open") {
    return jsonError("This request is already ordered or closed.", 400);
  }

  const quote = (
    await db
      .select()
      .from(quotes)
      .where(and(eq(quotes.id, quoteId), eq(quotes.requestId, requestId)))
  )[0];
  if (!quote) {
    return jsonError("Quote not found for this request.", 404);
  }

  const shop = (
    await db.select().from(shops).where(eq(shops.id, quote.shopId))
  )[0];

  // Commit the order
  await db.transaction(async (tx) => {
    await tx
      .update(quotes)
      .set({ isChosen: false })
      .where(and(eq(quotes.requestId, requestId), ne(quotes.id, quoteId)));
    await tx.update(quotes).set({ isChosen: true }).where(eq(quotes.id, quoteId));
    await tx
      .update(requests)
      .set({ status: "ordered", pickupDate, pickupTime })
      .where(eq(requests.id, requestId));
  });

  // Best-effort shop notification
  const pickupText =
    pickupDate || pickupTime ? formatPickup(pickupDate, pickupTime) : null;
  if (shop && shop.telegramChatId !== null) {
    try {
      const text = await renderTemplateFromDb(db, "order_confirm", {
        car: requestRow.makeName.toLowerCase(),
        model: requestRow.modelName.toLowerCase(),
        year: String(requestRow.year),
        part: (requestRow.partText ?? "").toLowerCase(),
        price: quote.priceSen !== null ? `RM ${(quote.priceSen / 100).toFixed(2)}` : "",
        pickup: pickupText,
      });
      const sent = await sendMessage(shop.telegramChatId, text);
      await db.insert(messages).values({
        requestId,
        shopId: shop.id,
        direction: "out",
        text,
        telegramMessageId: sent.message_id,
      });
    } catch (e) {
      // Logged; the order stays committed.
      console.error(
        "[order] shop notification failed:",
        safeTelegramError(e),
      );
    }
  }

  // Owner alert
  await alertOwner(db, "order", "owner_order", {
    shop: shop?.name ?? `shop ${quote.shopId}`,
    price: quote.priceSen !== null ? `RM ${(quote.priceSen / 100).toFixed(2)}` : "",
    car: requestRow.makeName.toLowerCase(),
    model: requestRow.modelName.toLowerCase(),
    year: String(requestRow.year),
    part: (requestRow.partText ?? "").toLowerCase(),
    pickup: pickupText,
    link: requestLink(process.env.APP_URL, requestId),
  });

  return Response.json({ ok: true, status: "ordered" });
}
