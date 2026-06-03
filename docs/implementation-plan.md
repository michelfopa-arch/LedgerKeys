# Property Management SaaS - End-to-End Implementation Plan

Date: 2026-06-03
Owner: Solo founder

## 1. Goal
Build and launch a production-ready multi-tenant property management SaaS that serves small-to-midsize landlords and property managers with strong automation, clear accounting visibility, and affordable pricing.

## 2. Strategic Principles
- Ship value in small, deployable increments.
- Prioritize cash collection, maintenance workflows, and owner transparency first.
- Prefer managed services over self-hosting to reduce operational burden.
- Keep architecture modular, but start as a well-structured modular monolith.
- Enforce security and tenancy boundaries from day one.

## 3. Selected Technology Stack
- Frontend: Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, React Hook Form, Zod
- Backend/API: Next.js Route Handlers + tRPC + background workers (QStash-triggered jobs)
- Database: Supabase PostgreSQL with Row Level Security (RLS)
- ORM: Prisma
- Auth: Supabase Auth (email/password + magic links + optional OAuth)
- Storage: Supabase Storage (documents)
- Payments: Stripe (rent invoices, autopay mandates, webhooks)
- Queue/async: Upstash QStash
- Observability: Sentry (errors), PostHog (product analytics), UptimeRobot (uptime)
- CI/CD: GitHub Actions + Vercel + Supabase migrations
- Hosting: Vercel (web/app) + Supabase (data/auth/storage)

## 4. Why This Stack for a Solo, Low-Budget Founder
- Lowest ops overhead with managed infrastructure.
- Fast iteration with one primary language (TypeScript).
- Built-in auth/storage/database to reduce custom infrastructure.
- Easy global deployment and previews with Vercel.
- Scales from MVP to meaningful revenue without re-platforming.

## 5. Execution Phases

## Phase 1 - Product and architecture (current)
- Market analysis and opportunity selection
- PRD and personas
- MVP definition and roadmap
- Technical architecture proposal

Exit criteria:
- PRD approved
- Architecture approved
- MVP scope frozen for build sprint

## Phase 2 - Foundation and platform setup
- Initialize monorepo structure
- Configure linting, formatting, strict TypeScript
- Establish Supabase project and database migrations
- Build auth, organization, tenancy, and RBAC foundations
- Configure CI checks and preview deployments

Exit criteria:
- User can sign up, create organization, and access tenant-isolated dashboard
- CI validates lint, type-check, and unit tests

## Phase 3 - Core domain implementation
- Properties, units, tenants, leases
- Rent schedules, invoices, payment recording
- Maintenance tickets and vendor assignment
- Messaging and notifications
- Document storage and retrieval
- Audit logs for high-risk actions

Exit criteria:
- Core end-to-end workflows function in production-like environment

## Phase 4 - Testing and quality hardening
- Unit and integration test coverage for critical domains
- E2E tests for signup -> lease -> payment -> maintenance flow
- Security tests: authorization boundaries and tenancy isolation
- Performance checks for key pages and API endpoints

Exit criteria:
- Test suite stable in CI
- No high-severity security gaps

## Phase 5 - DevOps, CI/CD, and operations
- Dockerfiles for local reproducible dev and CI jobs
- GitHub Actions for quality gates and migrations
- Secrets management and environment promotion strategy
- Monitoring dashboards and alert policies

Exit criteria:
- One-command local start
- Reliable deployment pipeline to production

## Phase 6 - Production deployment and go-live
- Production DNS and domain setup
- Data retention and backup policy validation
- Sentry and PostHog verification
- Soft launch with pilot customers

Exit criteria:
- Platform available publicly
- Pilot onboarding complete

## 6. Initial Repository Deliverables
- docs/phase-1-prd.md
- docs/phase-1-technical-architecture.md
- docs/implementation-plan.md

## 7. Build Commands (when Phase 2 begins)
- npm create next-app@latest . --ts --eslint --tailwind --app --src-dir --import-alias "@/*"
- npm install @supabase/supabase-js @supabase/ssr @prisma/client prisma zod react-hook-form @hookform/resolvers @tanstack/react-query @trpc/server @trpc/client @trpc/react-query stripe @stripe/stripe-js @stripe/react-stripe-js @sentry/nextjs posthog-js
- npm install -D typescript tsx vitest @vitest/coverage-v8 playwright @playwright/test eslint prettier lint-staged husky
- npx prisma init
- npx prisma migrate dev
- npm run dev

## 8. Risk Management
- Regulatory complexity (payments, landlord-tenant law): use clear disclaimers, state-level templates via integrations, and legal review before broad launch.
- Multi-tenant data leakage risk: enforce RLS and server-side authorization checks for every query.
- Payment disputes and failed ACH: implement retry logic, dunning states, and audit trails.
- Scope creep: lock MVP, defer advanced accounting and deep AI features to post-MVP.

## 9. Definition of Done
A feature is done only when:
- Functional requirements are implemented
- Authorization and tenant isolation are validated
- Tests are added and passing
- Monitoring is instrumented
- Documentation is updated
- Deployed successfully through CI/CD

## 10. Country Targeting Plan (US, Canada, France)

## Positioning by country
- US: operations automation for 20-150 units with faster rent collection and maintenance accountability.
- Canada: same core value with CAD support, tax-aware reporting, and bilingual communication readiness.
- France: French-first workflows with stronger compliance traceability and SEPA-friendly payment support.

## Product localization backlog (must complete before each launch)
- Internationalization: translation framework, locale routing, and content dictionaries.
- Formatting: country-aware currency, date/time, number, and address handling.
- Payments: US ACH/card, Canada card + available bank transfer methods, France SEPA-compatible flows through Stripe-supported methods.
- Documents: localized lease and notice templates via legal template providers.
- Tax/reporting: country-specific tax labels and export formats.
- Notifications: language-aware email and in-app templates.

## Rollout plan
- Wave 1 (US): English-only, USD, US payment rails.
- Wave 2 (Canada): English + optional French (Quebec), CAD support, tax labels for GST/HST.
- Wave 3 (France): full French UI, EUR, SEPA-enabled payments, France-specific document workflows.

## 11. Backup and Disaster Recovery Strategy

## Recovery objectives
- RPO target: <= 15 minutes for production database.
- RTO target: <= 4 hours for major incident restore.

## Data layers and backup method
- PostgreSQL (Supabase): enable point-in-time recovery and daily snapshots.
- Object storage (documents): scheduled bucket export to secondary cloud storage (daily full + hourly incremental manifest).
- Configuration/secrets: versioned infrastructure configs in GitHub; secrets in managed stores with quarterly rotation.

## Redundancy model
- Primary region: one Supabase production region close to initial users.
- Warm standby: secondary project for restore testing and emergency cutover readiness.
- App layer: Vercel multi-region edge delivery for frontend/API responsiveness.

## Validation and drills
- Weekly: automated backup job health checks and alert validation.
- Monthly: sample restore of latest snapshot into staging and integrity checks.
- Quarterly: full disaster recovery game day with timed RTO/RPO measurement.

## Incident runbook summary
1. Detect incident via monitoring alert.
2. Freeze writes for impacted subsystem if required.
3. Restore from PITR or latest valid snapshot into clean environment.
4. Run integrity checks (tenancy boundaries, payment ledger consistency, document links).
5. Switch traffic after validation and communicate status page updates.
6. Perform postmortem with prevention actions and updated runbook.

## 12. US State Launch Matrix (Initial Focus)

## Scoring model (1-5)
- Rental demand: size and growth of renter market in target metros.
- Legal complexity: lower complexity scores higher for launch speed.
- Support burden: lower expected legal/support escalation scores higher.
- ICP density: concentration of 20-150 unit operators.
- Distribution access: ease of reaching buyers through local channels.

Weighted formula:
- Priority Score = (0.30 x Rental demand) + (0.25 x Legal complexity) + (0.15 x Support burden) + (0.20 x ICP density) + (0.10 x Distribution access)

## Priority matrix

| State | Rental Demand | Legal Complexity | Support Burden | ICP Density | Distribution Access | Priority Score | Wave |
|---|---:|---:|---:|---:|---:|---:|---|
| Texas | 5 | 4 | 4 | 5 | 4 | 4.45 | A |
| Florida | 5 | 4 | 3 | 5 | 4 | 4.30 | A |
| Georgia | 4 | 4 | 4 | 4 | 4 | 4.00 | A |
| North Carolina | 4 | 4 | 4 | 4 | 3 | 3.90 | B |
| Arizona | 4 | 4 | 4 | 3 | 3 | 3.70 | B |

## Defer list (post-PMF)
- California: high legal and compliance complexity for early-stage team.
- New York: dense market but elevated legal/support burden.
- New Jersey: stricter regulatory and tenant-protection complexity.
- Oregon: more operational/legal complexity for eviction and notices.
- Washington, D.C.: high policy complexity relative to early ROI.

## Rollout windows
- Wave A (Day 0-60): Texas, Florida, Georgia.
- Wave B (Day 61-120): North Carolina, Arizona.

## Mandatory state launch gates
- State lease template and notice pack integrated and reviewed.
- Late fee and notice timeline rules configured by state.
- Compliance disclaimer shown at onboarding and template generation.
- At least 3 pilot customers in state complete rent + maintenance workflows.
- Support playbook and escalation contacts prepared for state-specific issues.

## Success criteria per state (first 60 days after launch)
- 10+ paying organizations onboarded.
- >= 70% of organizations complete first successful rent collection.
- Median maintenance response time < 24 hours.
- < 5% of support tickets require external legal clarification.
