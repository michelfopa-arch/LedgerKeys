# Technical Architecture Proposal - Property Management SaaS

Date: 2026-06-03
Version: 1.0

## 1. Architecture Goals
- Production-grade multi-tenant SaaS architecture
- Strong security and tenant isolation
- Fast delivery for a solo developer
- Low operational overhead and cost efficiency
- API-first foundation for future integrations

## 2. Recommended Cloud and Hosting Choice
Recommended deployment: Vercel + Supabase

## Why this is best for your constraints
- Solo-friendly operations: no server patching or cluster management.
- Cost efficient at low to medium scale with generous free/starter tiers.
- Fast developer velocity with preview deploys and managed Postgres/Auth/Storage.
- Scalable path without immediate re-architecture.

## Trade-off
- Slight vendor coupling to Vercel/Supabase. Acceptable for MVP to PMF stage.

## 3. System Architecture (high level)
- Web app and API served by Next.js on Vercel
- PostgreSQL, Auth, and object storage on Supabase
- Payment processing through Stripe + webhook handlers
- Async tasks via Upstash QStash callbacks
- Error monitoring with Sentry
- Product analytics with PostHog

## Request flow
1. User authenticates via Supabase Auth
2. App sends authenticated request with organization context
3. API validates RBAC and organization membership
4. Prisma queries Postgres with tenant constraints
5. Events written to audit log and notification pipeline
6. Optional async jobs handled by QStash-triggered endpoints

## 4. Architectural Style
- Modular monolith (single deployable app) with strict domain boundaries
- Domain modules:
  - Identity and Organizations
  - Properties and Units
  - Tenants and Leases
  - Billing and Payments
  - Maintenance and Vendors
  - Messaging and Notifications
  - Reporting and Analytics
  - Audit and Compliance

Rationale: fastest safe path for solo build while preserving clean extraction points for future services.

## 5. Multi-tenant Data Model Strategy
- Shared database, shared schema, tenant_id on every tenant-scoped table
- Supabase RLS policies enforce org isolation
- Server-side guardrails:
  - Every query requires resolved organization context
  - RBAC verification at service boundary
  - Cross-tenant operations forbidden by default

## Core entities
- organizations
- organization_memberships
- properties
- units
- tenants
- leases
- invoices
- invoice_line_items
- payments
- maintenance_tickets
- maintenance_comments
- vendors
- documents
- message_threads
- message_participants
- messages
- notifications
- audit_logs

## 6. Database Design Principles
- UUID primary keys
- created_at/updated_at timestamps on all mutable tables
- soft delete only where business-critical recovery is needed
- partial indexes for frequent filters (organization_id + status, due_date)
- immutable ledger-like event rows for payment and audit histories

## Example schema snippets
- organizations(id, name, plan_tier, created_at)
- organization_memberships(id, organization_id, user_id, role, status)
- leases(id, organization_id, unit_id, primary_tenant_id, start_date, end_date, rent_amount, due_day, status)
- invoices(id, organization_id, lease_id, period_start, period_end, total_amount, status, due_date)
- payments(id, organization_id, invoice_id, stripe_payment_intent_id, amount, status, paid_at)
- maintenance_tickets(id, organization_id, unit_id, tenant_id, priority, category, status, assigned_vendor_id)
- audit_logs(id, organization_id, actor_user_id, action, entity_type, entity_id, metadata_json, created_at)

## 7. API Design (API-first)
- Primary interface: type-safe tRPC endpoints
- Public integration-ready API: REST endpoints under /api/v1
- API versioning: semantic versioning at route namespace

## Example API surface
- POST /api/v1/auth/session
- GET /api/v1/properties
- POST /api/v1/properties
- GET /api/v1/units?property_id=
- POST /api/v1/leases
- POST /api/v1/invoices/generate
- POST /api/v1/payments/checkout-session
- POST /api/v1/maintenance/tickets
- PATCH /api/v1/maintenance/tickets/:id
- GET /api/v1/reports/rent-roll
- GET /api/v1/reports/delinquency

## API standards
- Idempotency keys for payment and invoice generation endpoints
- Cursor pagination for list endpoints
- Structured error envelopes with machine-readable codes
- Request validation via Zod schemas

## 8. Authentication and Authorization

## Authentication
- Supabase Auth with email/password and magic links
- Optional Google OAuth for business teams
- Short-lived access tokens and rotating refresh tokens

## Authorization
- RBAC roles:
  - platform_admin
  - organization_owner
  - property_manager
  - accountant
  - maintenance_coordinator
  - tenant
  - vendor

- Permission checks:
  - Resource-level ownership and membership
  - Action-based policy checks (create_lease, assign_vendor, export_report)

## 9. Security Controls
- HTTPS everywhere
- CSP, HSTS, and secure headers via Next.js middleware
- Input validation and output encoding to reduce injection/XSS risk
- CSRF protection for browser-based state-changing requests
- Secrets in Vercel/Supabase environment stores
- Rate limiting on auth, payment, and messaging endpoints
- Audit logging for high-risk actions
- Regular dependency vulnerability scanning in CI

## 10. Documents and Storage
- Supabase Storage buckets segmented by organization
- Signed URL access with short expiry
- MIME type and file size validation
- Malware scanning hook (post-MVP hardening)

## 11. Notifications and Messaging
- Event-driven notification service module
- Channels:
  - In-app (MVP)
  - Email (MVP)
  - SMS (roadmap)
- Template system with tenant/lease/ticket placeholders
- Delivery logs for traceability

## 12. Testing Strategy
- Unit tests: domain logic and utility functions
- Integration tests: API handlers + database interactions
- E2E tests: critical journeys in Playwright

## Minimum quality gates
- 80% coverage in core billing and tenancy modules
- All auth and RBAC tests green before release
- Payment webhook replay and idempotency tests required

## 13. CI/CD Pipeline
GitHub Actions workflows:
- Pull request pipeline:
  - install
  - lint
  - typecheck
  - unit/integration tests
  - build
- Main branch pipeline:
  - migration validation
  - deploy to Vercel production
  - post-deploy smoke tests

Supabase migration policy:
- All schema changes via migration files
- No manual production schema edits

## 14. Observability and Operations
- Sentry: backend/frontend error monitoring and release tracking
- PostHog: feature usage, funnel, retention analysis
- UptimeRobot: health endpoint checks
- Structured logs with correlation IDs

Alerts:
- Elevated error rate
- Payment webhook failures
- Auth failure spikes
- Database connection saturation

## 15. Performance and Scalability
- Server-side caching for read-heavy dashboards
- Pagination and incremental data loading
- Background jobs for heavy report generation
- Database index review per release
- CDN caching for static assets and marketing pages

## 16. SEO-Friendly Public Pages
- Marketing site on Next.js static generation + ISR
- Metadata, sitemap, robots, and Open Graph tags
- Fast Core Web Vitals baseline

## 17. Proposed Repository Structure
- apps/web
- packages/ui
- packages/config
- packages/domain
- packages/api
- packages/db
- packages/testing
- infra
- docs

## 18. Environment Strategy
- local
- preview
- production

Each environment has isolated:
- Database
- Auth settings
- Storage bucket namespace
- Stripe keys and webhook secrets

## 19. Backup and Recovery
- Target RPO: <= 15 minutes
- Target RTO: <= 4 hours
- PostgreSQL: enable point-in-time recovery and daily snapshots in Supabase
- Storage: daily bucket export and checksum manifest to secondary object storage account
- Backup encryption: at rest with provider-managed keys; transport over TLS
- Restore validation: monthly restore to staging with tenancy integrity and ledger consistency tests
- DR drills: quarterly end-to-end recovery exercise including incident communication
- Runbook ownership: documented incident commander steps with escalation contacts and status page process

## 20. Delivery Milestones
- Milestone A: Foundation and tenancy
- Milestone B: Property, tenant, lease domains
- Milestone C: Billing/payments and maintenance
- Milestone D: Reporting, hardening, and launch readiness

## 21. Commands for Phase 2 Kickoff
- npm create next-app@latest . --ts --eslint --tailwind --app --src-dir --import-alias "@/*"
- npm install @supabase/supabase-js @supabase/ssr @prisma/client prisma @trpc/server @trpc/client @trpc/react-query zod stripe @sentry/nextjs posthog-js
- npm install -D vitest @vitest/coverage-v8 @playwright/test
- npx prisma init
- npx prisma migrate dev
- npm run dev

## 22. Architecture Decision Summary
- Deployment platform: Vercel
- Data/auth/storage: Supabase
- Payment platform: Stripe
- App architecture: modular monolith, API-first
- Tenancy model: shared schema + RLS + service-level authorization
- Tooling priority: speed, security, and maintainability for solo development
