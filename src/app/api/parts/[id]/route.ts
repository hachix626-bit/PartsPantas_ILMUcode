import { eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, parts } from "@/db/schema";
import { jsonError, readJson, requireInt, requireName } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const partId = Number(id);
  if (!Number.isInteger(partId)) return jsonError("Invalid id.");

  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");

  const name = requireName(body.name);
  if (!name) return jsonError("Name is required.");

  const categoryId = requireInt(body.categoryId);
  if (categoryId === null) return jsonError("A valid category is required.");

  const existing = await db
    .select({ id: parts.id })
    .from(parts)
    .where(eq(parts.id, partId));
  if (existing.length === 0) return jsonError("Part not found.", 404);

  const category = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, categoryId));
  if (category.length === 0) return jsonError("Category not found.", 404);

  await db
    .update(parts)
    .set({ name, categoryId })
    .where(eq(parts.id, partId));
  return Response.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  const partId = Number(id);
  if (!Number.isInteger(partId)) return jsonError("Invalid id.");

  const deleted = await db
    .delete(parts)
    .where(eq(parts.id, partId))
    .returning({ id: parts.id });
  if (deleted.length === 0) return jsonError("Part not found.", 404);
  return Response.json({ ok: true });
}
