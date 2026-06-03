import { NextResponse } from "next/server";

import { getStripeWebhookState } from "@/lib/stripe-webhook-state";

export async function GET() {
  const state = getStripeWebhookState();
  return NextResponse.json(state);
}
