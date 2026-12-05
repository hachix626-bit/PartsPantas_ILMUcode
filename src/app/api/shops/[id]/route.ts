import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { categories, shopCategories, shops } from "@/db/schema";
import { jsonError, readJson, requireName } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const shopId = Number(id);
  if (!Number.isInteger(shopId)) return jsonError("Invalid id.");

  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");

  const name = requireName(body.name);
  if (!name) return jsonError("Name is required.");

  const phone =
    body.phone === null ||
    body.phone === undefined ||
    (typeof body.phone === "string" && body.phone.trim().length === 0)
      ? null
      : typeof body.phone === "string"
        ? body.phone.trim()
        : undefined;
  if (phone === undefined) return jsonError("Phone must be a string or null.");

  if (typeof body.active !== "boolean") {
    return jsonError("active must be true or false.");
  }

  const categoryIds = body.categoryIds;
  if (
    !Array.isArray(categoryIds) ||
    categoryIds.some((id) => typeof id !== "number")
  ) {
    return jsonError("categoryIds must be an array of category ids.");
  }

  const existing = await db
    .select({ id: shops.id })
    .from(shops)
    .where(eq(shops.id, shopId));
  if (existing.length === 0) return jsonError("Shop not found.", 404);

  if (categoryIds.length > 0) {
    const valid = await db
      .select({ id: categories.id })
      .from(categories)
      .where(inArray(categories.id, categoryIds));
    if (valid.length !== categoryIds.length) {
      return jsonError("One or more category ids are invalid.");
    }
  }

  await db
    .update(shops)
    .set({ name, phone, active: body.active })
    .where(eq(shops.id, shopId));

  // Replace the category set with the submitted one
  await db.delete(shopCategories).where(eq(shopCategories.shopId, shopId));
  if (categoryIds.length > 0) {
    await db
      .insert(shopCategories)
      .values(categoryIds.map((categoryId) => ({ shopId, categoryId })));
  }

  return Response.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  const shopId = Number(id);
  if (!Number.isInteger(shopId)) return jsonError("Invalid id.");

  const deleted = await db.transaction(async (tx) => {
    const rows = await tx
      .delete(shopCategories)
      .where(eq(shopCategories.shopId, shopId))
      .returning({ shopId: shopCategories.shopId });
    return tx
      .delete(shops)
      .where(eq(shops.id, shopId))
      .returning({ id: shops.id });
  });
  if (deleted.length === 0) return jsonError("Shop not found.", 404);
  return Response.json({ ok: true });
}
