import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "src/db/schema.ts",
  out: "drizzle",
  driver: "d1-http",
  dbCredentials: {
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID ?? "local",
    databaseId: process.env.CLOUDFLARE_DATABASE_ID ?? "00000000-0000-0000-0000-000000000001",
    token: process.env.CLOUDFLARE_D1_TOKEN ?? "local",
  },
});
