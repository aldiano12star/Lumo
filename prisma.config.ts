import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Load .env.local first (populated by `neon init` / `neon deploy`), then .env
config({ path: ".env.local" });
config({ path: ".env" });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Use direct (non-pooled) connection for schema migrations per Neon best practices
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "",
  },
});
