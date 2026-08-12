import { eq } from "drizzle-orm";
import { Webhook, WebhookVerificationError } from "standardwebhooks";
import type { Request, Response } from "express";

import { db } from "@/db/index.js";
import {
  checkoutSessions,
  orderItems,
  orders,
} from "@/db/schema.js";
import { getEnv } from "@/lib/env.js";

type PolarWebhookEvent = {
  type: string;
  data: {
    id: string;
    checkout_id?: string | null;
    metadata?: Record<string, unknown> | null;
    total_amount?: number | null;
  };
};

function headerValue(
  headers: Request["headers"],
  name: string
): string | undefined {
  const value = headers[name];
  if (Array.isArray(value)) return value[0];
  return value;
}

export async function polarWebhookHandler(req: Request, res: Response) {
  const env = getEnv();

  try {
    if (!env.POLAR_WEBHOOK_SECRET) {
      res.status(503).json({ success: false, error: "Polar webhooks not configured" });
      return;
    }

    const payload =
      req.body instanceof Buffer ? req.body.toString("utf8") : String(req.body);

    const webhookId = headerValue(req.headers, "webhook-id");
    const webhookTimestamp = headerValue(req.headers, "webhook-timestamp");
    const webhookSignature = headerValue(req.headers, "webhook-signature");

    if (!webhookId || !webhookTimestamp || !webhookSignature) {
      res.status(400).json({ success: false, error: "Missing webhook headers" });
      return;
    }

    const wh = new Webhook(env.POLAR_WEBHOOK_SECRET);
    const verified = wh.verify(payload, {
      "webhook-id": webhookId,
      "webhook-timestamp": webhookTimestamp,
      "webhook-signature": webhookSignature,
    }) as PolarWebhookEvent;

    if (verified.type === "order.paid") {
      await fulfillPaidOrder(verified.data);
    }

    res.status(202).json({ ok: true });
  } catch (err) {
    if (err instanceof WebhookVerificationError) {
      console.error("Polar webhook signature invalid", err);
      res.status(401).json({ success: false, error: "Invalid signature" });
      return;
    }

    console.error("Polar webhook error", err);
    res.status(400).json({ success: false, error: "Invalid webhook" });
  }
}

async function fulfillPaidOrder(data: PolarWebhookEvent["data"]) {
  const polarOrderId = data.id;
  if (!polarOrderId) return;

  const [existing] = await db
    .select({ id: orders.id })
    .from(orders)
    .where(eq(orders.polarOrderId, polarOrderId))
    .limit(1);

  if (existing) return;

  const sessionIdFromMeta = data.metadata?.checkout_session_id;
  const checkoutSessionId =
    typeof sessionIdFromMeta === "string" ? sessionIdFromMeta : undefined;

  let session =
    checkoutSessionId != null
      ? (
          await db
            .select()
            .from(checkoutSessions)
            .where(eq(checkoutSessions.id, checkoutSessionId))
            .limit(1)
        )[0]
      : undefined;

  if (!session && data.checkout_id) {
    session = (
      await db
        .select()
        .from(checkoutSessions)
        .where(eq(checkoutSessions.polarCheckoutId, data.checkout_id))
        .limit(1)
    )[0];
  }

  if (!session) {
    console.error("Polar order.paid: checkout session not found", {
      polarOrderId,
      checkout_id: data.checkout_id,
      metadata: data.metadata,
    });
    return;
  }

  await db.transaction(async (tx) => {
    const [order] = await tx
      .insert(orders)
      .values({
        userId: session.userId,
        status: "paid",
        polarCheckoutId: session.polarCheckoutId ?? data.checkout_id ?? null,
        polarOrderId,
        totalCents: session.totalCents,
      })
      .onConflictDoNothing({ target: orders.polarOrderId })
      .returning();

    if (!order) return;

    if (session.lines.length > 0) {
      await tx.insert(orderItems).values(
        session.lines.map((line) => ({
          orderId: order.id,
          productId: line.productId,
          quantity: line.quantity,
          unitPriceCents: line.unitPriceCents,
        }))
      );
    }
  });
}
