import {
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

export const requestStatus = ["open", "ordered", "closed"] as const;
export const requestShopStatus = [
  "sent",
  "opened",
  "quoted",
  "form_quoted",
  "no_stock",
  "failed",
] as const;
export const messageDirection = ["out", "in"] as const;

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
});

export const carMakes = sqliteTable("car_makes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
});

export const carModels = sqliteTable("car_models", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  makeId: integer("make_id")
    .notNull()
    .references(() => carMakes.id),
  name: text("name").notNull(),
  yearFrom: integer("year_from").notNull().default(2005),
  yearTo: integer("year_to").notNull().default(2026),
});

export const parts = sqliteTable("parts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  categoryId: integer("category_id")
    .notNull()
    .references(() => categories.id),
});

export const shops = sqliteTable("shops", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  phone: text("phone"),
  telegramChatId: integer("telegram_chat_id"),
  joinCode: text("join_code").notNull().unique(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .defaultNow(),
});

export const shopCategories = sqliteTable(
  "shop_categories",
  {
    shopId: integer("shop_id")
      .notNull()
      .references(() => shops.id),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id),
  },
  (table) => [primaryKey({ columns: [table.shopId, table.categoryId] })],
);

export const requests = sqliteTable("requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  makeName: text("make_name").notNull(),
  modelName: text("model_name").notNull(),
  year: integer("year").notNull(),
  partId: integer("part_id").references(() => parts.id),
  partText: text("part_text"),
  categoryId: integer("category_id").references(() => categories.id),
  note: text("note"),
  pickupDate: text("pickup_date"),
  pickupTime: text("pickup_time"),
  status: text("status").notNull().default("open"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .defaultNow(),
});

export const requestShops = sqliteTable("request_shops", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  requestId: integer("request_id")
    .notNull()
    .references(() => requests.id),
  shopId: integer("shop_id")
    .notNull()
    .references(() => shops.id),
  telegramMessageId: integer("telegram_message_id"),
  formToken: text("form_token").notNull().unique(),
  status: text("status").notNull().default("sent"),
  submittedAt: integer("submitted_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .defaultNow(),
});

export const quotes = sqliteTable("quotes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  requestId: integer("request_id")
    .notNull()
    .references(() => requests.id),
  shopId: integer("shop_id")
    .notNull()
    .references(() => shops.id),
  priceSen: integer("price_sen"),
  rawText: text("raw_text").notNull(),
  conditionNote: text("condition_note"),
  pickupNote: text("pickup_note"),
  isChosen: integer("is_chosen", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .defaultNow(),
});

export const messages = sqliteTable("messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  requestId: integer("request_id")
    .notNull()
    .references(() => requests.id),
  shopId: integer("shop_id")
    .notNull()
    .references(() => shops.id),
  direction: text("direction").notNull(),
  text: text("text").notNull(),
  telegramMessageId: integer("telegram_message_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .defaultNow(),
});

export const messageTemplates = sqliteTable("message_templates", {
  key: text("key").primaryKey(),
  body: text("body").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .defaultNow(),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// Type helpers
export type RequestStatus = (typeof requestStatus)[number];
export type RequestShopStatus = (typeof requestShopStatus)[number];
export type MessageDirection = (typeof messageDirection)[number];
