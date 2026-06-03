# Stripe CLI Webhook Setup

Use this guide to test Stripe webhooks locally against the app endpoint at `/api/webhooks/stripe`.

## Prerequisites

- Stripe CLI installed
- `npm run dev` running in the project
- `.env.local` contains `STRIPE_SECRET_KEY` and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`

## Install Stripe CLI on Windows

```powershell
winget install --id Stripe.StripeCli -e
```

Verify the install:

```powershell
stripe --version
```

## Log in to Stripe

```powershell
npm run stripe:login
```

## Start Local Webhook Forwarding

One-command option (recommended):

```powershell
npm run dev:stripe
```

Manual option, run the app in one terminal:

```powershell
npm run dev
```

In a second terminal, forward Stripe events to the local webhook endpoint:

```powershell
npm run stripe:listen
```

Stripe CLI will print a signing secret that starts with `whsec_...`.

Copy that value into:

```env
STRIPE_WEBHOOK_SECRET=whsec_...
```

## Events to Test

The webhook endpoint currently accepts these event types:

- `checkout.session.completed`
- `payment_intent.succeeded`
- `payment_intent.payment_failed`

## Notes

- Do not use the Stripe Dashboard webhook secret for local testing unless the endpoint is publicly reachable.
- The local CLI signing secret is only for your current machine/session.
- For production, create a real webhook endpoint in the Stripe Dashboard and use that production signing secret instead.