import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, parts } from "@/db/schema";
import { jsonError, readJson, requireInt, requireName } from "@/lib/api";

export async function GET() {
  const rows = await db
    .select({
      id: parts.id,
      name: parts.name,
      categoryId: parts.categoryId,
      categoryName: categories.name,
    })
    .from(parts)
    .innerJoin(categories, eq(parts.categoryId, categories.id))
    .orderBy(asc(categories.name), asc(parts.name));
  return Response.json(rows);
}

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");

  const name = requireName(body.name);
  if (!name) return jsonError("Name is required.");

  const categoryId = requireInt(body.categoryId);
  if (categoryId === null) return jsonError("A valid category is required.");

  const category = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, categoryId));
  if (category.length === 0) return jsonError("Category not found.", 404);

  const inserted = await db.insert(parts).values({ name, categoryId });
  const part = await db
    .select()
    .from(parts)
    .where(eq(parts.id, Number(inserted.lastInsertRowid)));
  return Response.json(part[0], { status: 201 });
}
