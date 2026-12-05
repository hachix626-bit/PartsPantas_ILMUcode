import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { carMakes } from "@/db/schema";
import { jsonError, readJson, requireName } from "@/lib/api";

export async function GET() {
  const makes = await db.select().from(carMakes).orderBy(asc(carMakes.name));
  return Response.json(makes);
}

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");

  const name = requireName(body.name);
  if (!name) return jsonError("Name is required.");

  const existing = await db
    .select({ id: carMakes.id })
    .from(carMakes)
    .where(eq(carMakes.name, name));
  if (existing.length > 0) {
    return jsonError(`Make "${name}" already exists.`, 409);
  }

  const inserted = await db.insert(carMakes).values({ name });
  const make = await db
    .select()
    .from(carMakes)
    .where(eq(carMakes.id, Number(inserted.lastInsertRowid)));
  return Response.json(make[0], { status: 201 });
}
