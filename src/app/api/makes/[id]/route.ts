import { eq } from "drizzle-orm";
import { db } from "@/db";
import { carMakes, carModels } from "@/db/schema";
import { jsonError, readJson, requireName } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const makeId = Number(id);
  if (!Number.isInteger(makeId)) return jsonError("Invalid id.");

  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");

  const name = requireName(body.name);
  if (!name) return jsonError("Name is required.");

  const existing = await db
    .select({ id: carMakes.id })
    .from(carMakes)
    .where(eq(carMakes.id, makeId));
  if (existing.length === 0) return jsonError("Make not found.", 404);

  const duplicate = await db
    .select({ id: carMakes.id })
    .from(carMakes)
    .where(eq(carMakes.name, name));
  if (duplicate.some((row) => row.id !== makeId)) {
    return jsonError(`Make "${name}" already exists.`, 409);
  }

  await db.update(carMakes).set({ name }).where(eq(carMakes.id, makeId));
  return Response.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  const makeId = Number(id);
  if (!Number.isInteger(makeId)) return jsonError("Invalid id.");

  const models = await db
    .select({ id: carModels.id })
    .from(carModels)
    .where(eq(carModels.makeId, makeId));
  if (models.length > 0) {
    return jsonError(
      "This make still has models. Delete its models first.",
      409,
    );
  }

  const deleted = await db
    .delete(carMakes)
    .where(eq(carMakes.id, makeId))
    .returning({ id: carMakes.id });
  if (deleted.length === 0) return jsonError("Make not found.", 404);
  return Response.json({ ok: true });
}
