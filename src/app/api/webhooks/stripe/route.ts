import Stripe from "stripe";
import { NextResponse } from "next/server";

import { getServerEnv } from "@/lib/env";
import { setStripeWebhookState } from "@/lib/stripe-webhook-state";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handledEventTypes = new Set([
  "checkout.session.completed",
  "payment_intent.succeeded",
  "payment_intent.payment_failed",
]);

function getStripeClient() {
  const env = getServerEnv();

  return new Stripe(env.STRIPE_SECRET_KEY, {
    apiVersion: "2026-05-27.dahlia",
  });
}

export async function POST(request: Request) {
  const env = getServerEnv();
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing Stripe signature" }, { status: 400 });
  }

  const payload = await request.text();
  const stripe = getStripeClient();

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(payload, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid Stripe webhook payload";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (handledEventTypes.has(event.type)) {
    setStripeWebhookState({
      lastEventType: event.type,
      lastEventAt: new Date().toISOString(),
      lastHandled: true,
    });
    return NextResponse.json({ received: true, handled: true, type: event.type });
  }

  setStripeWebhookState({
    lastEventType: event.type,
    lastEventAt: new Date().toISOString(),
    lastHandled: false,
  });

  return NextResponse.json({ received: true, handled: false, type: event.type });
}