import express from "express";
import cors from "cors";
import morgan from "morgan";
import helmet from "helmet";
import { clerkMiddleware } from "@clerk/express";
import { clerkWebhookHandler } from "@/webhooks/clerk.js";
import { polarWebhookHandler } from "@/webhooks/polar.js";
import { getEnv } from "@/lib/env.js";
import meRouter from "@/routes/me.route.js";
import productRouter from "@/routes/product.route.js";
import streamRouter from "@/routes/stream.route.js";
import checkoutRouter from "@/routes/checkout.route.js";
import { notFoundMiddleware } from "@/middlewares/not-found.middleware.js";
import { errorMiddleware } from "@/middlewares/error.middleware.js";

import fs from "node:fs";
import path from "node:path";

const app = express();
const env = getEnv();

const rawJson = express.raw({
  type: "application/json",
  limit: "1mb",
});

// Webhooks need the raw body for signature verification — register before express.json().
app.post("/webhooks/clerk", rawJson, (req, res) => {
  void clerkWebhookHandler(req, res);
});

app.post("/webhooks/polar", rawJson, (req, res) => {
  void polarWebhookHandler(req, res);
});
//middlewares
app.use(express.json());
app.use(
  express.urlencoded({
    extended: true,
  })
);
app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
  })
);
app.use(helmet());
app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));
app.use(clerkMiddleware());

// API routes (register before optional SPA fallback)
app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/", (_req, res) => {
  res.send("Hello World");
});

app.use("/api/me", meRouter);
app.use("/api/product", productRouter);
app.use("/api/stream", streamRouter);
app.use("/api/checkout", checkoutRouter);
// Optional: serve a static frontend from ./public (e.g. Next `output: "export"`).
// With separate Render services, Next runs on its own — this stays unused unless you add a public/ build.
const publicDir = path.join(process.cwd(), "public");

if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir));

  app.get("/{*splat}", (req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }

    if (req.path.startsWith("/api") || req.path.startsWith("/webhooks")) {
      next();
      return;
    }

    res.sendFile(path.join(publicDir, "index.html"), (err) => next(err));
  });
}
//error handling
app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
