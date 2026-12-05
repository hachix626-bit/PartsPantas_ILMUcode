/**
 * Seed the database with fake sample data.
 *
 * Safe to re-run: adds only missing rows, matching by natural key
 * (name / join_code). Nothing existing is modified or duplicated.
 *
 * With `--clean`: deletes all request, quote, message, shop, car, model,
 * part and category data first, then re-seeds. Message templates and
 * settings are kept.
 */
import { and, eq, inArray } from "drizzle-orm";
import { createDb, schema } from "./index";

const {
  categories,
  carMakes,
  carModels,
  parts,
  shops,
  shopCategories,
  requests,
  requestShops,
  quotes,
  messages,
  messageTemplates,
  settings,
} = schema;

const db = createDb();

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
  {
    name: "Demo Auto Parts Sdn Bhd",
    phone: "000-000 0001",
    joinCode: "aaaa11112222",
  },
  {
    name: "Contoh Spareparts Enterprise",
    phone: "000-000 0002",
    joinCode: "bbbb33334444",
  },
  {
    name: "Fake Motor Trading",
    phone: "000-000 0003",
    joinCode: "cccc55556666",
  },
  {
    name: "Sample Parts Kingdom",
    phone: null,
    joinCode: "dddd77778888",
  },
];

// Each shop is tagged with 2 or 3 categories.
const shopCategoryData: Record<string, string[]> = {
  aaaa11112222: ["Engine parts", "Brakes and suspension", "Electrical"],
  bbbb33334444: ["Body and accessories", "Paint"],
  cccc55556666: ["Engine parts", "Electrical"],
  dddd77778888: ["Brakes and suspension", "Body and accessories", "Paint"],
};

// Message templates — only inserted if missing; never overwritten, so any
// edits made through the app survive re-seeding. A missing row means
// "use the default text" in code (see src/lib/templates.ts), so seeding
// them is optional and just makes the texts editable in the app sooner.
import { DEFAULT_TEMPLATES, TEMPLATE_KEYS } from "../lib/templates";

const templateData = TEMPLATE_KEYS.map((key) => ({
  key,
  body: DEFAULT_TEMPLATES[key],
}));

// Settings — only inserted if missing; existing values are never overwritten
// (owner_chat_id and owner_link_code are set at runtime by the app).
const settingData = [
  { key: "owner_chat_id", value: "" },
  { key: "owner_name", value: "PartsPantas Owner" },
  { key: "owner_link_code", value: "" },
  { key: "alert_shop_reply", value: "1" },
  { key: "alert_order", value: "1" },
];

async function clean() {
  // Order respects foreign keys: children first.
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
  // Templates and settings are intentionally kept.
}

async function seed() {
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
        .where(
          and(eq(carModels.makeId, make.id), eq(carModels.name, modelName)),
        );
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
  for (const [joinCode, categoryNames] of Object.entries(shopCategoryData)) {
    const shop = shopsByCode.get(joinCode);
    if (!shop) continue;
    for (const categoryName of categoryNames) {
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
        await db
          .insert(shopCategories)
          .values({ shopId: shop.id, categoryId });
      }
    }
  }

  // Message templates (natural key: key) — insert if missing only
  for (const template of templateData) {
    const existing = await db
      .select({ key: messageTemplates.key })
      .from(messageTemplates)
      .where(eq(messageTemplates.key, template.key));
    if (existing.length === 0) {
      await db.insert(messageTemplates).values(template);
    }
  }

  // Drop keys no longer used by the app
  const usedTemplateKeys = TEMPLATE_KEYS;
  const allTemplates = await db
    .select({ key: messageTemplates.key })
    .from(messageTemplates);
  const obsoleteTemplates = allTemplates
    .map((t) => t.key)
    .filter((key) => !usedTemplateKeys.includes(key as never));
  if (obsoleteTemplates.length > 0) {
    await db
      .delete(messageTemplates)
      .where(inArray(messageTemplates.key, obsoleteTemplates));
  }

  // Settings (natural key: key) — insert if missing only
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

async function main() {
  const cleanRequested = process.argv.slice(2).includes("--clean");
  if (cleanRequested) {
    console.log("Cleaning existing data (templates and settings are kept)...");
    await clean();
  }
  await seed();
  console.log("Seed complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
