import { AppError } from "@/utils/app-error.js";

import type { Env } from "./env.js";

type CheckoutCreateBody = {
  products: string[];
  prices?: Record<
    string,
    Array<{
      amount_type: "fixed";
      price_amount: number;
      price_currency: string;
    }>
  >;
  success_url: string;
  return_url?: string;
  external_customer_id?: string;
  customer_email?: string;
  metadata?: Record<string, string | number | boolean>;
};

export async function polarCreateCheckout(env: Env, body: CheckoutCreateBody) {
  const token = env.POLAR_ACCESS_TOKEN;
  if (!token) {
    throw new AppError("Payments are not configured", 503, {
      reason: "POLAR_ACCESS_TOKEN is not set",
    });
  }

  const base = env.POLAR_API_BASE.replace(/\/$/, "");
  const res = await fetch(`${base}/v1/checkouts/`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new AppError("Polar checkout failed", 502, {
      status: res.status,
      body: errText,
    });
  }

  const data = (await res.json()) as { id: string; url: string };
  if (!data.id || !data.url) {
    throw new AppError("Polar checkout returned an invalid response", 502);
  }

  return { id: data.id, url: data.url };
}
