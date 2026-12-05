/**
 * Clean seed: wipeAll deletes all request, shop, car, part and category
 * data (children first, then parents, autoincrement counters reset) while
 * keeping message_templates and settings; runSeed then re-inserts the
 * fake sample data. Used by the /database page, scripts/reset.ts and
 * scripts/seed.ts.
 */
import { sql } from "drizzle-orm";
import { db } from "./index";
import {
  categories,
  carMakes,
  carModels,
  messages,
  messageTemplates,
  parts,
  quotes,
  requestShops,
  requests,
  settings,
  shopCategories,
  shops,
} from "./schema";
import { TEMPLATE_DEFS } from "../lib/templates";

/** Delete all catalog and transactional data, then reset autoincrement. */
export async function wipeAll(): Promise<void> {
  // Children first, then parents.
  await db.delete(messages);
  await db.delete(quotes);
  await db.delete(requestShops);
  await db.delete(requests);
  await db.delete(shopCategories);
  await db.delete(shops);
  await db.delete(parts);
  await db.delete(carModels);
  await db.delete(carMakes);
  await db.delete(categories);
  await db.delete(messageTemplates);
  await db.delete(settings);

  // Reset autoincrement counters (deleting from sqlite_sequence).
  await db.run(
    sql`DELETE FROM sqlite_sequence WHERE name IN (
      'messages', 'quotes', 'request_shops', 'requests', 'shops',
      'parts', 'car_models', 'car_makes', 'categories'
    )`,
  );
}

const categoryNames = [
  "Engine parts",
  "Brakes and suspension",
  "Electrical",
  "Body and accessories",
  "Paint",
];

const makeModelData: Record<string, string[]> = {
  Perodua: ["Myvi", "Axia", "Bezza", "Alza", "Aruz"],
  Proton: ["Saga", "Persona", "Iriz", "X50", "X70"],
  Honda: ["City", "Civic"],
  Toyota: ["Vios", "Hilux"],
  Nissan: ["Almera"],
};

const partData: Record<string, string[]> = {
  "Engine parts": [
    "Air filter",
    "Oil filter",
    "Spark plug",
    "Timing belt",
    "Water pump",
    "Radiator",
    "Engine mounting",
  ],
  "Brakes and suspension": ["Brake pads", "Brake disc", "Absorber", "Lower arm"],
  Electrical: ["Battery", "Alternator", "Starter motor", "Headlamp"],
  "Body and accessories": ["Front bumper", "Rear bumper", "Side mirror", "Bonnet"],
  Paint: ["Touch-up paint (by colour code)"],
};

// FAKE shop names — placeholders for demo purposes, no real businesses.
// Join codes are 12-character hex (deterministic so re-runs don't duplicate).
// The last shop has no phone number.
const shopData = [
  { name: "Demo Auto Parts Sdn Bhd", phone: "000-000 0001", joinCode: "aaaa11112222" },
  { name: "Contoh Spareparts Enterprise", phone: "000-000 0002", joinCode: "bbbb33334444" },
  { name: "Fake Motor Trading", phone: "000-000 0003", joinCode: "cccc55556666" },
  { name: "Sample Parts Kingdom", phone: null, joinCode: "dddd77778888" },
];

// Each shop is tagged with 2 or 3 categories.
const shopCategoryData: Record<string, string[]> = {
  aaaa11112222: ["Engine parts", "Brakes and suspension", "Electrical"],
  bbbb33334444: ["Body and accessories", "Paint"],
  cccc55556666: ["Engine parts", "Electrical"],
  dddd77778888: ["Brakes and suspension", "Body and accessories", "Paint"],
};

// Message templates from the spec 1.8 defaults. Only inserted if missing;
// never overwritten, so app edits survive re-seeding.
const templateData = TEMPLATE_DEFS.map((t) => ({ key: t.key, body: t.defaultBody }));

// Settings — only inserted if missing; existing values are never
// overwritten (owner_chat_id and owner_link_code are set at runtime).
const settingData = [
  { key: "owner_chat_id", value: "" },
  { key: "owner_name", value: "PartsPantas Owner" },
  { key: "owner_link_code", value: "" },
  { key: "alert_shop_reply", value: "1" },
  { key: "alert_order", value: "1" },
];

/** Insert the fake sample data (additive; safe to run on existing data). */
export async function runSeed(): Promise<void> {
  const { and, eq, inArray } = await import("drizzle-orm");

  // Categories (natural key: name — unique)
  for (const name of categoryNames) {
    const existing = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.name, name));
    if (existing.length === 0) {
      await db.insert(categories).values({ name });
    }
  }
  const allCategories = await db.select().from(categories);
  const categoryIds = new Map(allCategories.map((c) => [c.name, c.id]));

  // Car makes and models (natural key: make + model name)
  for (const [makeName, modelNames] of Object.entries(makeModelData)) {
    let make = (
      await db.select().from(carMakes).where(eq(carMakes.name, makeName))
    )[0];
    if (!make) {
      const inserted = await db.insert(carMakes).values({ name: makeName });
      make = { id: Number(inserted.lastInsertRowid), name: makeName };
    }
    for (const modelName of modelNames) {
      const existing = await db
        .select({ id: carModels.id })
        .from(carModels)
        .where(and(eq(carModels.makeId, make.id), eq(carModels.name, modelName)));
      if (existing.length === 0) {
        await db.insert(carModels).values({ makeId: make.id, name: modelName });
      }
    }
  }

  // Parts (natural key: category + name)
  for (const [categoryName, partNames] of Object.entries(partData)) {
    const categoryId = categoryIds.get(categoryName);
    if (!categoryId) continue;
    for (const name of partNames) {
      const existing = await db
        .select({ id: parts.id })
        .from(parts)
        .where(and(eq(parts.categoryId, categoryId), eq(parts.name, name)));
      if (existing.length === 0) {
        await db.insert(parts).values({ name, categoryId });
      }
    }
  }

  // Shops (natural key: join_code)
  for (const shop of shopData) {
    const existing = await db
      .select({ id: shops.id })
      .from(shops)
      .where(eq(shops.joinCode, shop.joinCode));
    if (existing.length === 0) {
      await db.insert(shops).values(shop);
    }
  }

  // Shop categories (natural key: shop + category)
  const allShops = await db.select().from(shops);
  const shopsByCode = new Map(allShops.map((s) => [s.joinCode, s]));
  for (const [joinCode, shopCategoryNames] of Object.entries(shopCategoryData)) {
    const shop = shopsByCode.get(joinCode);
    if (!shop) continue;
    for (const categoryName of shopCategoryNames) {
      const categoryId = categoryIds.get(categoryName);
      if (!categoryId) continue;
      const existing = await db
        .select({ categoryId: shopCategories.categoryId })
        .from(shopCategories)
        .where(
          and(
            eq(shopCategories.shopId, shop.id),
            eq(shopCategories.categoryId, categoryId),
          ),
        );
      if (existing.length === 0) {
        await db.insert(shopCategories).values({ shopId: shop.id, categoryId });
      }
    }
  }

  // Message templates — insert if missing only
  for (const template of templateData) {
    const existing = await db
      .select({ key: messageTemplates.key })
      .from(messageTemplates)
      .where(eq(messageTemplates.key, template.key));
    if (existing.length === 0) {
      await db.insert(messageTemplates).values(template);
    }
  }

  // Drop template keys no longer used by the app
  const usedTemplateKeys = new Set(TEMPLATE_DEFS.map((t) => t.key));
  const allTemplates = await db
    .select({ key: messageTemplates.key })
    .from(messageTemplates);
  const obsoleteTemplates = allTemplates
    .map((t) => t.key)
    .filter((key) => !usedTemplateKeys.has(key));
  if (obsoleteTemplates.length > 0) {
    await db
      .delete(messageTemplates)
      .where(inArray(messageTemplates.key, obsoleteTemplates));
  }

  // Settings — insert if missing only
  for (const setting of settingData) {
    const existing = await db
      .select({ key: settings.key })
      .from(settings)
      .where(eq(settings.key, setting.key));
    if (existing.length === 0) {
      await db.insert(settings).values(setting);
    }
  }

  // Drop keys no longer used by the app
  const usedKeys = settingData.map((s) => s.key);
  const allSettings = await db.select({ key: settings.key }).from(settings);
  const obsolete = allSettings
    .map((s) => s.key)
    .filter((key) => !usedKeys.includes(key));
  if (obsolete.length > 0) {
    await db.delete(settings).where(inArray(settings.key, obsolete));
  }
}

/**
 * Clean seed: wipe everything, then re-seed. Templates are wiped then
 * re-inserted at their default texts; settings are wiped then re-inserted
 * at defaults (runtime values like owner_chat_id are lost — the UI warns
 * about this via the RESET confirmation).
 */
export async function cleanSeed(): Promise<void> {
  await wipeAll();
  await runSeed();
}
