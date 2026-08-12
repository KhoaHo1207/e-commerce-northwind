import http from "node:http";
import https from "node:https";

import { CronJob } from "cron";

import { getEnv } from "@/lib/env.js";

const env = getEnv();

/**
 * Keep-alive for Render free tier (~15m idle sleep).
 * Ping this API's /api/health — not FRONTEND_URL (Vercel has no that route).
 * On Render, RENDER_EXTERNAL_URL is injected automatically.
 */
function healthUrl() {
  const base =
    process.env.RENDER_EXTERNAL_URL?.replace(/\/$/, "") ||
    process.env.BACKEND_URL?.replace(/\/$/, "") ||
    `http://127.0.0.1:${env.PORT}`;

  return `${base}/api/health`;
}

const job = new CronJob("*/14 * * * *", function () {
  const url = healthUrl();
  const client = url.startsWith("https:") ? https : http;

  client
    .get(url, (res) => {
      if (res.statusCode === 200) {
        console.log("Keep-alive OK", url);
      } else {
        console.log("Keep-alive failed", res.statusCode, url);
      }
    })
    .on("error", (e) => console.error("Keep-alive error", url, e));
});

export default job;
