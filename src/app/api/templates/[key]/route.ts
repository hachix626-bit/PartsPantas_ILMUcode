/**
 * Message template endpoints. A missing row means "use the default";
 * PUT saves an override, DELETE would remove it (the editor's Reset
 * deletes the row).
 */
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { messageTemplates } from "@/db/schema";
import { jsonError, readJson } from "@/lib/api";
import { getTemplateDef } from "@/lib/templates";

type Params = { params: Promise<{ key: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { key } = await params;
  const def = getTemplateDef(key);
  if (!def) return jsonError("Unknown template key.", 404);

  const rows = await db
    .select({ body: messageTemplates.body, updatedAt: messageTemplates.updatedAt })
    .from(messageTemplates)
    .where(eq(messageTemplates.key, key));

  return Response.json({
    key,
    label: def.label,
    description: def.description,
    placeholders: def.placeholders,
    defaultBody: def.defaultBody,
    body: rows[0]?.body ?? def.defaultBody,
    saved: rows.length > 0,
    updatedAt: rows[0]?.updatedAt ?? null,
  });
}

export async function PUT(request: Request, { params }: Params) {
  const { key } = await params;
  const def = getTemplateDef(key);
  if (!def) return jsonError("Unknown template key.", 404);

  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");
  if (typeof body.body !== "string" || body.body.trim().length === 0) {
    return jsonError("body must be a non-empty string.");
  }

  const existing = await db
    .select({ key: messageTemplates.key })
    .from(messageTemplates)
    .where(eq(messageTemplates.key, key));

  if (existing.length > 0) {
    await db
      .update(messageTemplates)
      .set({ body: body.body, updatedAt: new Date() })
      .where(eq(messageTemplates.key, key));
  } else {
    await db.insert(messageTemplates).values({
      key,
      body: body.body,
      updatedAt: new Date(),
    });
  }

  return Response.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Params) {
  const { key } = await params;
  const def = getTemplateDef(key);
  if (!def) return jsonError("Unknown template key.", 404);

  await db.delete(messageTemplates).where(eq(messageTemplates.key, key));
  return Response.json({ ok: true });
}
