import { eq } from "drizzle-orm";
import { db } from "@/db";
import { carModels } from "@/db/schema";
import { jsonError, readJson, requireInt, requireName } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const modelId = Number(id);
  if (!Number.isInteger(modelId)) return jsonError("Invalid id.");

  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");

  const name = requireName(body.name);
  if (!name) return jsonError("Name is required.");

  const yearFrom = requireInt(body.yearFrom, 1900, 2100);
  if (yearFrom === null) return jsonError("year_from must be a valid year.");
  const yearTo = requireInt(body.yearTo, 1900, 2100);
  if (yearTo === null) return jsonError("year_to must be a valid year.");
  if (yearFrom > yearTo) {
    return jsonError("year_from must be less than or equal to year_to.");
  }

  const existing = await db
    .select({ id: carModels.id })
    .from(carModels)
    .where(eq(carModels.id, modelId));
  if (existing.length === 0) return jsonError("Model not found.", 404);

  await db
    .update(carModels)
    .set({ name, yearFrom, yearTo })
    .where(eq(carModels.id, modelId));
  return Response.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  const modelId = Number(id);
  if (!Number.isInteger(modelId)) return jsonError("Invalid id.");

  const deleted = await db
    .delete(carModels)
    .where(eq(carModels.id, modelId))
    .returning({ id: carModels.id });
  if (deleted.length === 0) return jsonError("Model not found.", 404);
  return Response.json({ ok: true });
}
