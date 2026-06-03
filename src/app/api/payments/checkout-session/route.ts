import Stripe from "stripe";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getServerEnv } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const checkoutSessionSchema = z.object({
  email: z.string().email().optional(),
  successUrl: z.string().url().optional(),
  cancelUrl: z.string().url().optional(),
  amount: z.number().int().positive().default(2500),
  currency: z.string().default("usd"),
});

function getStripeClient() {
  const env = getServerEnv();

  return new Stripe(env.STRIPE_SECRET_KEY, {
    apiVersion: "2026-05-27.dahlia",
  });
}

export async function POST(request: NextRequest) {
  const env = getServerEnv();
  const body = await request.json();
  const parsed = checkoutSessionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const stripe = getStripeClient();
  const origin = new URL(env.APP_URL).origin;
  const successUrl = parsed.data.successUrl ?? `${origin}/?payment=success`;
  const cancelUrl = parsed.data.cancelUrl ?? `${origin}/?payment=cancelled`;

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: parsed.data.email,
    success_url: successUrl,
    cancel_url: cancelUrl,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: parsed.data.currency,
          product_data: {
            name: "LedgerKeys test payment",
            description: "Local Stripe payment flow test",
          },
          unit_amount: parsed.data.amount,
        },
      },
    ],
    metadata: {
      source: "local-test",
    },
  });

  return NextResponse.json({ id: session.id, url: session.url });
}
