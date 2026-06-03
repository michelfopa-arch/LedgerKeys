type StripeWebhookState = {
  lastEventType: string | null;
  lastEventAt: string | null;
  lastHandled: boolean;
};

const globalForStripeWebhookState = globalThis as unknown as {
  stripeWebhookState?: StripeWebhookState;
};

if (!globalForStripeWebhookState.stripeWebhookState) {
  globalForStripeWebhookState.stripeWebhookState = {
    lastEventType: null,
    lastEventAt: null,
    lastHandled: false,
  };
}

export function getStripeWebhookState() {
  return globalForStripeWebhookState.stripeWebhookState!;
}

export function setStripeWebhookState(next: StripeWebhookState) {
  globalForStripeWebhookState.stripeWebhookState = next;
}
