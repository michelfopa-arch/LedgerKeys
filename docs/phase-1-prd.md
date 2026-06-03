# PRD - Property Management SaaS

Date: 2026-06-03
Version: 1.0
Product codename: LedgerKeys

## 1. Executive Summary
LedgerKeys is a multi-tenant property management platform for small-to-midsize landlords and property managers who have outgrown spreadsheets and lightweight tools but cannot justify enterprise-grade pricing.

The product focuses on three outcomes:
- Get paid faster and more reliably
- Resolve maintenance with less manual coordination
- Provide owner-grade transparency without accounting overhead

## 2. Market Research and Opportunity

## Market signal summary
The market is crowded at two ends:
- Enterprise-heavy platforms (Buildium, AppFolio, DoorLoop) optimize for broad coverage, integrations, and larger portfolios.
- Lightweight landlord tools (Avail, RentRedi, Stessa, Baselane) prioritize simplicity and low entry cost.

## Common competitor strengths
- End-to-end basic workflows: listing, screening, lease, rent collection, maintenance
- Growing AI messaging around automation
- Strong payment and reporting narratives

## Persistent pain points observed
- Pricing complexity or rapid cost increase as portfolio grows
- Fragmented workflows for owner reporting, maintenance coordination, and compliance artifacts
- Limited operational automation for mid-size portfolios (20-300 units)
- Weak auditability for team actions in lower-cost tools

## Opportunity statement
Build the "operating system for 20-300 units" that combines:
- Mid-market operational rigor (RBAC, audit logs, workflows)
- SMB affordability and transparent pricing
- Fast setup for solo operators and small teams

## 3. Target Audience

## Primary target
- Independent property managers and landlord operators managing 20-300 units
- Team size: 1-20 staff
- Mixed portfolios: single-family, small multifamily, and light commercial

## Secondary target
- Real estate agencies expanding into property management services
- Investor groups with distributed ownership entities needing clear reporting

## Buyer and user roles
- Economic buyer: owner/operator, agency principal
- Primary users: property managers, leasing coordinators, maintenance coordinators, bookkeepers
- External users: tenants, vendors, property owners/investors

## Geographic go-to-market focus: US, Canada, France

## United States (launch market)
- Why first: largest TAM, mature online payment adoption, broad PM software familiarity.
- ICP priority: independent operators with 20-150 units in landlord-friendly states.
- Differentiator message: faster rent collection and maintenance SLAs with audit-ready workflows.
- Localization requirements: USD, Imperial units, US date formats, ACH/card rails, state-aware lease templates through integrations.

## Canada (wave 2)
- Why second: similar operating model to US and strong digital adoption.
- ICP priority: 20-120 unit operators in Ontario, Alberta, and British Columbia.
- Differentiator message: transparent operations and bilingual-ready tenant communication.
- Localization requirements: CAD and USD support, GST/HST handling in reporting, regional lease document packs, optional French UI content for Quebec.

## France (wave 3)
- Why third: attractive urban rental density but stronger localization/regulatory needs.
- ICP priority: agences immobilieres and gestion locative teams managing 20-200 units.
- Differentiator message: workflow automation plus compliance-friendly records and traceability.
- Localization requirements: full French UI, EUR, metric units, DD/MM/YYYY date formats, IBAN/SEPA payment support via Stripe-enabled methods, localized legal document workflows.

## Cross-country rollout sequence
- Stage 1 (US): prove rent + maintenance + reporting retention loop.
- Stage 2 (Canada): expand with currency/tax/reporting localization.
- Stage 3 (France): launch with full language + payments + compliance localization.

## 4. Product Positioning
"Run a professional property operation without enterprise software overhead."

## Value proposition
- Fast time-to-value: from signup to first rent collection in under 1 day
- Built-in controls: tenant-safe portals, role permissions, complete audit trails
- Practical automation: reminders, recurring charges, maintenance routing, payment follow-up

## 5. User Personas

## Persona A: Independent Operator Olivia
- Portfolio: 45 units
- Pain: too much manual tracking across spreadsheets and payment apps
- Goals: reduce late rent, centralize communication, simplify taxes
- Success metric: cut admin time by 40%

## Persona B: Growth Manager Gabe
- Portfolio: 180 units
- Team: 6 internal staff + external vendors
- Pain: no reliable workflow accountability, owner reporting is slow
- Goals: enforce process consistency, reduce maintenance resolution time
- Success metric: resolve 80% of maintenance tickets within SLA

## Persona C: Agency Principal Priya
- Portfolio: new PM business line, 70 units and growing
- Pain: needs branded professionalism and clear client reporting
- Goals: scale operations without hiring too early
- Success metric: onboard 3 new owner clients per quarter

## Persona D: Tenant Tara
- Pain: unclear repair status, payment friction
- Goals: easy payment options, transparent maintenance updates
- Success metric: improved tenant satisfaction and retention

## 6. Problem Statements
- Property managers lack an affordable platform with both automation and governance.
- Financial and operational data are split across disconnected tools.
- Tenants and vendors face inconsistent communication and delayed resolution.
- Owners/investors do not receive timely, trustworthy portfolio reporting.

## 7. Product Goals and Non-Goals

## Goals (Year 1)
- Launch a production MVP with full core operations for 20-300 unit operators
- Reach strong retention via rent collection and maintenance stickiness
- Establish API-first architecture for future integrations

## Non-goals (MVP)
- Full double-entry general ledger replacement for complex accounting firms
- HOA-specific or large institutional enterprise custom modules
- Native mobile apps (responsive web first)

## 8. MVP Scope

## MVP must-have capabilities
- Multi-tenant organizations and workspace switching
- Property and unit management
- Tenant profiles and lifecycle states
- Lease creation, renewal, and termination tracking
- Rent schedules, invoices, and online payment tracking
- Maintenance request intake, assignment, status workflow
- Vendor directory and work-order linkage
- Document upload and role-based access
- In-app messaging tied to tenant and maintenance context
- Notification engine (email + in-app)
- Dashboard with occupancy, delinquency, and maintenance KPIs
- Role-based access control and audit logs
- Core exportable reports (rent roll, arrears, maintenance, basic P&L-like summary)

## MVP exclusions
- Advanced budgeting/forecasting
- Full accounting suite parity with enterprise products
- Marketplace ecosystem and public API monetization
- AI copilots beyond simple workflow assist

## 9. Future Roadmap

## R1 (0-3 months after MVP)
- QuickBooks Online bi-directional sync
- Automated late fee rules and dunning automation
- Owner portal enhancements with scheduled reports
- SLA dashboard and escalation policies

## R2 (3-6 months)
- Open API and webhook subscriptions
- Advanced automation builder (no-code rules)
- Inspection workflows with photo evidence templates
- Bulk operations and data import wizard enhancements

## R3 (6-12 months)
- AI-assisted message drafting and ticket triage
- Predictive delinquency and churn risk signals
- Vendor performance scoring and procurement insights
- Optional native mobile app shells

## 10. Functional Requirements

## FR-1 Tenancy and identity
- Users can belong to one or more organizations.
- Every request must resolve organization context.
- Organization data must be isolated by policy and query-level enforcement.

## FR-2 Properties and units
- CRUD for properties and units
- Unit availability and occupancy state tracking
- Property-level document and contact metadata

## FR-3 Tenant and lease lifecycle
- Tenant invite, verification, and profile
- Lease terms, rent amount, due rules, renewal dates
- Move-in/move-out workflows and status transitions

## FR-4 Billing and payments
- Recurring rent charge generation
- Invoice lifecycle: draft, issued, paid, partial, overdue, void
- Stripe-backed payment methods and webhook reconciliation

## FR-5 Maintenance and vendors
- Tenant-submitted ticket intake with attachments
- Priority, category, SLA timers
- Vendor assignment, cost tracking, status updates

## FR-6 Messaging and notifications
- Threaded messaging per context (tenant, lease, maintenance)
- Event-triggered notifications with template system

## FR-7 Reporting and dashboard
- Rent roll, delinquency aging, occupancy, maintenance cycle time
- Date range filters, CSV export

## FR-8 Security and compliance
- RBAC at organization scope
- Immutable audit logs for key actions
- Data retention and deletion workflows by policy

## 11. Non-Functional Requirements
- Availability: 99.9% target for app and API
- Performance: p95 page load under 2.5s on broadband; p95 API latency under 300ms for standard queries
- Security: encrypted in transit and at rest, RLS enforcement, secrets in managed vaults
- Scalability: support 1,000 organizations and 500,000 units without architectural rewrite
- Accessibility: WCAG 2.1 AA baseline
- Observability: centralized error tracking, structured logs, alerting

## 12. Success Metrics

## North star
- Gross rent processed monthly through platform

## Activation
- Time to first property < 20 min
- Time to first tenant invite < 30 min
- Time to first successful payment < 24 hrs

## Retention and engagement
- Monthly active organizations
- 90-day logo retention
- Weekly maintenance ticket completion ratio

## Operational quality
- Payment failure recovery rate
- Average maintenance resolution time
- Support tickets per active organization

## 13. Pricing Strategy (initial)
- Starter: up to 20 units, low monthly base + transaction fee
- Growth: 21-150 units, per-unit pricing with lower transaction fee
- Pro: 151+ units, negotiated add-ons and premium support

Pricing principle: transparent, predictable, and cheaper than hiring equivalent operational overhead.

## 14. Risks and Mitigations
- Regulatory complexity by jurisdiction: start with clear disclaimers and template-driven guidance; partner integrations for legal forms.
- Payment disputes/returns: robust ledger states, retries, and communication workflows.
- Data leakage between tenants: enforce RLS + service-layer authorization checks + test suites.
- Scope bloat: freeze MVP and use strict change-control process.
- International expansion risk: release by country with feature flags and country-scoped compliance checklists.

## 15. Launch Plan
- Private alpha: 5-10 pilot organizations (20-150 units)
- Beta: 25-50 organizations with migration support
- Public launch: self-serve onboarding, pricing page, and case studies

## 16. Phase 1 Completion Summary
- Competitor landscape analyzed
- Clear target segment selected
- Differentiated opportunity identified
- MVP and roadmap defined
- PRD ready for architecture execution
