import { getAuth } from "@clerk/express";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db/index.js";
import {
  checkoutSessions,
  products,
  type CheckoutSessionLine,
} from "@/db/schema.js";
import { getEnv } from "@/lib/env.js";
import { polarCreateCheckout } from "@/lib/polar.js";
import { getLocalUser } from "@/lib/users.js";
import { asyncHandler } from "@/middlewares/async-handler.middleware.js";
import { AppError } from "@/utils/app-error.js";

const env = getEnv();

const cartSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().positive(),
      })
    )
    .min(1),
});

/** Merge duplicate product lines so DB id count matches unique products. */
function mergeCartItems(
  items: Array<{ productId: string; quantity: number }>
) {
  const qtyById = new Map<string, number>();
  for (const item of items) {
    qtyById.set(
      item.productId,
      (qtyById.get(item.productId) ?? 0) + item.quantity
    );
  }
  return [...qtyById.entries()].map(([productId, quantity]) => ({
    productId,
    quantity,
  }));
}

export const createCheckout = asyncHandler(async (req, res) => {
  const { userId, isAuthenticated } = getAuth(req);

  if (!userId || !isAuthenticated) {
    throw new AppError("Unauthorized", 401);
  }

  const parsed = cartSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError("Invalid cart", 400, parsed.error.flatten());
  }

  if (!env.POLAR_ACCESS_TOKEN || !env.POLAR_CHECKOUT_PRODUCT_ID) {
    throw new AppError("Payments are not configured", 503, {
      reason: "Polar access token or checkout product id is not set",
    });
  }

  const productId = env.POLAR_CHECKOUT_PRODUCT_ID;

  const localUser = await getLocalUser(userId);
  if (!localUser) {
    throw new AppError("Account not synced yet", 409);
  }

  const mergedItems = mergeCartItems(parsed.data.items);
  const ids = mergedItems.map((i) => i.productId);

  const prodRows = await db
    .select()
    .from(products)
    .where(and(inArray(products.id, ids), eq(products.active, true)));

  if (prodRows.length !== ids.length) {
    throw new AppError("Invalid cart", 400, {
      reason: "One or more products are invalid or inactive",
    });
  }

  const byId = new Map(prodRows.map((p) => [p.id, p]));
  let totalCents = 0;
  const lines: CheckoutSessionLine[] = [];

  for (const line of mergedItems) {
    const p = byId.get(line.productId)!;
    totalCents += p.priceCents * line.quantity;
    lines.push({
      productId: p.id,
      quantity: line.quantity,
      unitPriceCents: p.priceCents,
    });
  }

  if (totalCents < 10) {
    throw new AppError(
      "Total below Polar minimum (USD requires at least 10 cents)",
      400
    );
  }

  const [session] = await db
    .insert(checkoutSessions)
    .values({
      userId: localUser.id,
      lines,
      totalCents,
      currency: "usd",
    })
    .returning();

  if (!session) {
    throw new AppError("Failed to create checkout session", 500);
  }

  try {
    const successUrl = `${env.FRONTEND_URL}/checkout/return?checkout_id={CHECKOUT_ID}`;
    const returnUrl = `${env.FRONTEND_URL}/cart`;

    const checkout = await polarCreateCheckout(env, {
      products: [productId],
      prices: {
        [productId]: [
          {
            amount_type: "fixed",
            price_currency: "usd",
            price_amount: totalCents,
          },
        ],
      },
      success_url: successUrl,
      return_url: returnUrl,
      external_customer_id: userId,
      metadata: { checkout_session_id: session.id },
    });

    await db
      .update(checkoutSessions)
      .set({ polarCheckoutId: checkout.id })
      .where(eq(checkoutSessions.id, session.id));

    res.status(200).json({
      success: true,
      message: "Checkout created",
      data: { checkoutUrl: checkout.url, checkoutSessionId: session.id },
    });
  } catch (err) {
    // Avoid orphan sessions without a Polar checkout id.
    await db
      .delete(checkoutSessions)
      .where(eq(checkoutSessions.id, session.id));
    throw err;
  }
});
