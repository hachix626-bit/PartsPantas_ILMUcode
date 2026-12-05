import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "turso",
  schema: "./src/db/schema.ts",
  dbCredentials: {
    url: process.env.DATABASE_URL || "file:./data/app.db",
    authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
  },
});
