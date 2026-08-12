/**
 * Must be imported before other app modules so Sentry can instrument Express/pg/etc.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as Sentry from "@sentry/node";
import { nodeProfilingIntegration } from "@sentry/profiling-node";
import dotenv from "dotenv";

dotenv.config({
  path: path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../.env"
  ),
});

const dsn = process.env.SENTRY_DSN?.trim();
const environment = process.env.NODE_ENV || "development";

Sentry.init({
  dsn: dsn || undefined,
  enabled: Boolean(dsn),
  environment,
  integrations: [nodeProfilingIntegration()],
  tracesSampleRate: environment === "production" ? 0.1 : 1.0,
  profilesSampleRate: environment === "production" ? 0.1 : 1.0,
});
