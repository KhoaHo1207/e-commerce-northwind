import path from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";
import { z } from "zod";

// Load .env before any Zod parse. ESM imports are hoisted, so calling
// dotenv.config() in server.ts after other imports is too late (db/getEnv already ran).
dotenv.config({
  path: path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../../.env"
  ),
});

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z.coerce.number().default(3001),
  DATABASE_URL: z.string().min(1),

  CLERK_PUBLISHABLE_KEY: z.string().min(1),
  CLERK_SECRET_KEY: z.string().min(1),
  CLERK_WEBHOOK_SECRET: z.string().min(1),

  STREAM_API_KEY: z.string().min(1),
  STREAM_API_SECRET: z.string().min(1),

  IMAGEKIT_URL_ENDPOINT: z.string().url(),
  IMAGEKIT_PUBLIC_KEY: z.string().min(1),
  IMAGEKIT_PRIVATE_KEY: z.string().min(1),

  FRONTEND_URL: z.string().url(),

  SENTRY_DSN: z.preprocess(
    (v) => (v === "" || v == null ? undefined : v),
    z.string().url().optional()
  ),

  POLAR_ACCESS_TOKEN: z.preprocess(
    (v) => (v === "" || v == null ? undefined : v),
    z.string().min(1).optional()
  ),
  POLAR_WEBHOOK_SECRET: z.preprocess(
    (v) => (v === "" || v == null ? undefined : v),
    z.string().min(1).optional()
  ),
  POLAR_API_BASE: z.string().url().default("https://sandbox-api.polar.sh"),
  POLAR_CHECKOUT_PRODUCT_ID: z.preprocess(
    (v) => (v === "" || v == null ? undefined : v),
    z.string().uuid().optional()
  ),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv() {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    console.error("Invalid environment variables:", parsed.error);

    throw new Error("Invalid environment variables");
  }

  return parsed.data;
}

let cachedEnv: Env | null = null;

export function getEnv() {
  if (!cachedEnv) {
    cachedEnv = loadEnv();
  }

  return cachedEnv;
}
