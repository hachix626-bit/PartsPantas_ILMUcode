/**
 * Template resolution: read the customized body from the message_templates
 * table, falling back to the spec 1.8 default when the row is missing.
 */
import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { messageTemplates } from "@/db/schema";
import { DEFAULT_TEMPLATES, renderTemplate } from "@/lib/templates";
import { formatPickup, formatPrice } from "@/lib/format";
import type { TemplateKey } from "@/lib/templates";

export async function getTemplateBody(
  db: Db,
  key: TemplateKey,
): Promise<string> {
  const rows = await db
    .select({ body: messageTemplates.body })
    .from(messageTemplates)
    .where(eq(messageTemplates.key, key));
  return rows[0]?.body ?? DEFAULT_TEMPLATES[key];
}

export type TemplateValues = Record<string, string | null | undefined>;

/**
 * Fetch a template body and render it in one step. Values with helper
 * formatting are passed as plain strings (e.g. use formatPrice for price).
 */
export async function renderTemplateFromDb(
  db: Db,
  key: TemplateKey,
  values: TemplateValues,
): Promise<string> {
  const body = await getTemplateBody(db, key);
  return renderTemplate(body, values);
}

export { formatPickup, formatPrice };
