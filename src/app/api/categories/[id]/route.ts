import { eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, parts } from "@/db/schema";
import { jsonError, readJson, requireName } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const categoryId = Number(id);
  if (!Number.isInteger(categoryId)) return jsonError("Invalid id.");

  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");

  const name = requireName(body.name);
  if (!name) return jsonError("Name is required.");

  const existing = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, categoryId));
  if (existing.length === 0) return jsonError("Category not found.", 404);

  const duplicate = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.name, name));
  if (duplicate.some((row) => row.id !== categoryId)) {
    return jsonError(`Category "${name}" already exists.`, 409);
  }

  await db
    .update(categories)
    .set({ name })
    .where(eq(categories.id, categoryId));
  return Response.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  const categoryId = Number(id);
  if (!Number.isInteger(categoryId)) return jsonError("Invalid id.");

  const linkedParts = await db
    .select({ id: parts.id })
    .from(parts)
    .where(eq(parts.categoryId, categoryId));
  if (linkedParts.length > 0) {
    return jsonError(
      `This category still has ${linkedParts.length} part${linkedParts.length === 1 ? "" : "s"}. Move or delete them first.`,
      409,
    );
  }

  const deleted = await db
    .delete(categories)
    .where(eq(categories.id, categoryId))
    .returning({ id: categories.id });
  if (deleted.length === 0) return jsonError("Category not found.", 404);
  return Response.json({ ok: true });
}
