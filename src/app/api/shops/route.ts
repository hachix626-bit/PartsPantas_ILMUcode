import { randomBytes } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, shopCategories, shops } from "@/db/schema";
import { jsonError, readJson, requireName } from "@/lib/api";

/** 12-character random hex join code. */
function generateJoinCode(): string {
  return randomBytes(6).toString("hex");
}

export async function GET() {
  const rows = await db
    .select({
      id: shops.id,
      name: shops.name,
      phone: shops.phone,
      telegramChatId: shops.telegramChatId,
      joinCode: shops.joinCode,
      active: shops.active,
    })
    .from(shops)
    .orderBy(asc(shops.name));

  const links = await db
    .select({
      shopId: shopCategories.shopId,
      categoryId: shopCategories.categoryId,
      categoryName: categories.name,
    })
    .from(shopCategories)
    .innerJoin(categories, eq(shopCategories.categoryId, categories.id))
    .orderBy(asc(categories.name));

  const byShop = new Map<number, { id: number; name: string }[]>();
  for (const link of links) {
    const list = byShop.get(link.shopId) ?? [];
    list.push({ id: link.categoryId, name: link.categoryName });
    byShop.set(link.shopId, list);
  }

  return Response.json(
    rows.map((shop) => ({
      ...shop,
      categories: byShop.get(shop.id) ?? [],
    })),
  );
}

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");

  const name = requireName(body.name);
  if (!name) return jsonError("Name is required.");

  const phone =
    typeof body.phone === "string" && body.phone.trim().length > 0
      ? body.phone.trim()
      : null;

  const categoryIds = body.categoryIds;
  if (
    !Array.isArray(categoryIds) ||
    categoryIds.some((id) => typeof id !== "number")
  ) {
    return jsonError("categoryIds must be an array of category ids.");
  }

  const inserted = await db
    .insert(shops)
    .values({ name, phone, joinCode: generateJoinCode() });
  const shopId = Number(inserted.lastInsertRowid);

  if (categoryIds.length > 0) {
    const valid = await db
      .select({ id: categories.id })
      .from(categories);
    const validIds = new Set(valid.map((c) => c.id));
    const unknown = categoryIds.filter((id) => !validIds.has(id));
    if (unknown.length > 0) {
      await db.delete(shops).where(eq(shops.id, shopId));
      return jsonError(`Unknown category id: ${unknown[0]}.`);
    }
    await db
      .insert(shopCategories)
      .values(
        categoryIds.map((categoryId) => ({ shopId, categoryId })),
      );
  }

  const shop = await db.select().from(shops).where(eq(shops.id, shopId));
  return Response.json(shop[0], { status: 201 });
}
