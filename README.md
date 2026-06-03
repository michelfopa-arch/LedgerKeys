# LedgerKeys - Property Management SaaS

Production-oriented property management SaaS foundation focused on 20-300 unit operators.

## Current Scope

- Next.js 16 + TypeScript app shell
- Prisma domain schema for tenancy, leases, billing, maintenance, and audit logs
- Supabase auth client bootstrapping and authenticated route guard helper
- RBAC policy map with unit tests
- API endpoints:
	- `GET /api/health`
	- `GET /api/v1/organizations`
	- `POST /api/v1/organizations`
- GitHub Actions CI pipeline

## Required Accounts (You Need to Create These)

1. Supabase project (database, auth, storage)
2. Stripe account (test keys and webhook endpoint)
3. Vercel account (deployment)

Once these are created, add credentials into `.env.local` using `.env.example`.

## Local Setup

1. Install dependencies

```bash
npm install
```

2. Create local env file

```bash
cp .env.example .env.local
```

3. Set database URL and generate Prisma client

```bash
npm run db:generate
```

4. Run schema migration

```bash
npm run db:migrate
```

5. Start local app

```bash
npm run dev
```

## Quality Gates

```bash
npm run lint
npm run typecheck
npm run test
```

## Repo Docs

- `docs/phase-1-prd.md`
- `docs/phase-1-technical-architecture.md`
- `docs/implementation-plan.md`

## Next Implementation Steps

1. Implement organization onboarding UI and workspace switching.
2. Connect Supabase auth callbacks and session middleware.
3. Add property/unit CRUD with authorization checks.
4. Implement first payment workflow with Stripe test mode.
