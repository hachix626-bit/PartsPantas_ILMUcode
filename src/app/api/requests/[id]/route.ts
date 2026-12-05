import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { quotes, requests, requestShops, shops } from "@/db/schema";
import { jsonError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const requestId = Number(id);
  if (!Number.isInteger(requestId)) return jsonError("Invalid id.");

  const request = (
    await db.select().from(requests).where(eq(requests.id, requestId))
  )[0];
  if (!request) return jsonError("Request not found.", 404);

  const sentRows = await db
    .select({
      id: requestShops.id,
      shopId: shops.id,
      shopName: shops.name,
      status: requestShops.status,
      telegramMessageId: requestShops.telegramMessageId,
      formToken: requestShops.formToken,
      submittedAt: requestShops.submittedAt,
      createdAt: requestShops.createdAt,
    })
    .from(requestShops)
    .innerJoin(shops, eq(requestShops.shopId, shops.id))
    .where(eq(requestShops.requestId, requestId))
    .orderBy(asc(shops.name));

  const quoteRows = await db
    .select({
      id: quotes.id,
      shopId: quotes.shopId,
      shopName: shops.name,
      priceSen: quotes.priceSen,
      rawText: quotes.rawText,
      conditionNote: quotes.conditionNote,
      pickupNote: quotes.pickupNote,
      isChosen: quotes.isChosen,
      createdAt: quotes.createdAt,
    })
    .from(quotes)
    .innerJoin(shops, eq(quotes.shopId, shops.id))
    .where(eq(quotes.requestId, requestId))
    .orderBy(asc(quotes.priceSen));

  return Response.json({
    request,
    shops: sentRows,
    quotes: quoteRows,
  });
}
