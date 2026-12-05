import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { carMakes, carModels } from "@/db/schema";
import { jsonError, readJson, requireInt, requireName } from "@/lib/api";

export async function GET() {
  const rows = await db
    .select({
      id: carModels.id,
      makeId: carModels.makeId,
      makeName: carMakes.name,
      name: carModels.name,
      yearFrom: carModels.yearFrom,
      yearTo: carModels.yearTo,
    })
    .from(carModels)
    .innerJoin(carMakes, eq(carModels.makeId, carMakes.id))
    .orderBy(asc(carMakes.name), asc(carModels.name));
  return Response.json(rows);
}

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");

  const name = requireName(body.name);
  if (!name) return jsonError("Name is required.");

  const makeId = requireInt(body.makeId);
  if (makeId === null) return jsonError("A valid make is required.");

  const make = await db
    .select({ id: carMakes.id })
    .from(carMakes)
    .where(eq(carMakes.id, makeId));
  if (make.length === 0) return jsonError("Make not found.", 404);

  const yearFrom = requireInt(body.yearFrom, 1900, 2100) ?? 2005;
  const yearTo = requireInt(body.yearTo, 1900, 2100) ?? 2026;
  if (yearFrom > yearTo) {
    return jsonError("year_from must be less than or equal to year_to.");
  }

  const inserted = await db
    .insert(carModels)
    .values({ makeId, name, yearFrom, yearTo });
  const model = await db
    .select()
    .from(carModels)
    .where(eq(carModels.id, Number(inserted.lastInsertRowid)));
  return Response.json(model[0], { status: 201 });
}
