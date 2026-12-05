import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, parts } from "@/db/schema";
import { jsonError, readJson, requireName } from "@/lib/api";

export async function GET() {
  const rows = await db
    .select({
      id: categories.id,
      name: categories.name,
      partCount: db.$count(parts, eq(parts.categoryId, categories.id)),
    })
    .from(categories)
    .orderBy(asc(categories.name));
  return Response.json(rows);
}

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");

  const name = requireName(body.name);
  if (!name) return jsonError("Name is required.");

  const existing = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.name, name));
  if (existing.length > 0) {
    return jsonError(`Category "${name}" already exists.`, 409);
  }

  const inserted = await db.insert(categories).values({ name });
  const category = await db
    .select()
    .from(categories)
    .where(eq(categories.id, Number(inserted.lastInsertRowid)));
  return Response.json(category[0], { status: 201 });
}
