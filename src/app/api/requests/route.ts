import { randomBytes } from "node:crypto";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { parts, requests, requestShops, shops } from "@/db/schema";
import { jsonError, optionalInt, readJson, requireInt, requireName } from "@/lib/api";
import { renderTemplateFromDb } from "@/lib/template-resolver";
import { getTemplateDef } from "@/lib/templates";
import { safeTelegramError, sendMessage } from "@/lib/telegram";

/** 12-character random hex form token. */
function formToken(): string {
  return randomBytes(6).toString("hex");
}

export async function GET() {
  const rows = await db
    .select({
      id: requests.id,
      makeName: requests.makeName,
      modelName: requests.modelName,
      year: requests.year,
      partText: requests.partText,
      status: requests.status,
      createdAt: requests.createdAt,
    })
    .from(requests)
    .orderBy(desc(requests.createdAt), desc(requests.id));
  return Response.json(rows);
}

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");

  const makeName = requireName(body.makeName);
  if (!makeName) return jsonError("Make is required.");
  const modelName = requireName(body.modelName);
  if (!modelName) return jsonError("Model is required.");
  const year = requireInt(body.year, 1900, 2100);
  if (year === null) return jsonError("Year must be a valid year.");

  // Part: either a known part id, or free text via "Other".
  const partId = optionalInt(body.partId) ?? null;
  const partText =
    typeof body.partText === "string" && body.partText.trim().length > 0
      ? body.partText.trim()
      : null;
  if (partId === null && !partText) {
    return jsonError("Choose a part or select Other with a part name.");
  }

  const categoryId = optionalInt(body.categoryId) ?? null;
  const note =
    typeof body.note === "string" && body.note.trim().length > 0
      ? body.note.trim()
      : null;

  const shopIds = body.shopIds;
  if (
    !Array.isArray(shopIds) ||
    shopIds.length === 0 ||
    shopIds.some((id) => typeof id !== "number")
  ) {
    return jsonError("Select at least one connected shop.");
  }

  // Only active, connected shops can be selected
  const selected = await db
    .select({
      id: shops.id,
      active: shops.active,
      telegramChatId: shops.telegramChatId,
    })
    .from(shops);
  const byId = new Map(selected.map((s) => [s.id, s]));
  const targets = shopIds.map((id) => byId.get(id));
  if (targets.some((t) => !t)) {
    return jsonError("Unknown shop in shopIds.");
  }
  if (targets.some((t) => !t!.active)) {
    return jsonError("Cannot send to an inactive shop.");
  }
  if (targets.some((t) => t!.telegramChatId === null)) {
    return jsonError("Cannot send to a shop that is not connected.");
  }

  // Resolve the display part text and category
  let resolvedPartText = partText;
  let resolvedCategoryId = categoryId;
  if (partId !== null) {
    const part = (
      await db.select().from(parts).where(eq(parts.id, partId))
    )[0];
    if (!part) return jsonError("Part not found.", 404);
    resolvedPartText = part.name;
    if (resolvedCategoryId === null) resolvedCategoryId = part.categoryId;
  }

  const inserted = await db.insert(requests).values({
    makeName,
    modelName,
    year,
    partId: partId ?? null,
    partText: resolvedPartText,
    categoryId: resolvedCategoryId ?? null,
    note,
    status: "open",
  });
  const requestId = Number(inserted.lastInsertRowid);

  const appUrl = process.env.APP_URL?.replace(/\/+$/, "") ?? "";
  const noStockLabel =
    getTemplateDef("no_stock_button")?.defaultBody ?? "Tiada stok / No stock";

  // Broadcast to each selected shop; per-shop failures don't stop the rest.
  await Promise.all(
    targets.map(async (target) => {
      const shop = target!;
      const token = formToken();
      const row = await db
        .insert(requestShops)
        .values({ requestId, shopId: shop.id, formToken: token, status: "sent" })
        .returning({ id: requestShops.id });
      const requestShopId = row[0].id;

      const formUrl = appUrl ? `${appUrl}/quote/${token}` : null;
      const text = await renderTemplateFromDb(db, "request", {
        car: makeName.toLowerCase(),
        model: modelName.toLowerCase(),
        year: String(year),
        part: resolvedPartText!.toLowerCase(),
        note,
        form_url: formUrl,
      });

      try {
        const sent = await sendMessage(shop.telegramChatId!, text, {
          replyMarkup: {
            inline_keyboard: [
              [
                {
                  text: noStockLabel,
                  callback_data: `nostock:${requestShopId}`,
                },
              ],
            ],
          },
        });
        await db
          .update(requestShops)
          .set({ telegramMessageId: sent.message_id, status: "sent" })
          .where(eq(requestShops.id, requestShopId));
      } catch (e) {
        console.error(
          `[requests] send to shop ${shop.id} failed:`,
          safeTelegramError(e),
        );
        await db
          .update(requestShops)
          .set({ status: "failed" })
          .where(eq(requestShops.id, requestShopId));
      }
    }),
  );

  return Response.json({ requestId }, { status: 201 });
}
