# WORLDSERVA — Universal Services Ecosystem

WORLDSERVA is the new public-facing identity and long-term direction of this project: a modular digital ecosystem intended to connect people, businesses, services and opportunities across industries and countries.

## Public website

- `index.html` is the WORLDSERVA public homepage and service-category directory.
- `assets/worldserva-mark.svg` is the WORLDSERVA globe mark.
- `/auth/` provides account registration and sign-in.
- `/account/` lets signed-in members update their display name, saved language preference and password.
- `/services/` is the public directory of approved providers' published services.
- `/provider/` is the authenticated provider workspace.
- `/portal/` is the authenticated member workspace.
- `/admin/` is the restricted marketplace moderation console.

The homepage's 24 service areas describe the intended scope of the ecosystem. They are not a claim that every category or service is already operational. Modules must be designed, integrated, tested and released in stages.

## Current marketplace capabilities in source

The committed source includes:

- Supabase account registration, sign-in and member-profile bootstrap.
- A seeded directory of 24 service categories.
- Provider profile applications and private service-listing drafts.
- Provider and listing submission for review.
- Owner/operations moderation with audit-event recording.
- Public discovery of approved providers' published listings.
- Authenticated customer service enquiries.
- Customer/provider request inboxes, private messages and request status updates.
- Member-side cancellation of eligible requests.

These capabilities depend on the matching Supabase migrations being applied to the hosted project. The migrations are committed in GitHub but are **not confirmed as applied to hosted Supabase**. A passing GitHub Actions workflow validates repository checks; it does not prove hosted database setup or live end-to-end operation.

Apply migrations `0019_worldserva_member_bootstrap.sql`, `0020_worldserva_marketplace_foundation.sql`, `0021_worldserva_moderation.sql`, and `0022_worldserva_service_requests.sql` in order, after confirming the earlier required migrations. The first WORLDSERVA owner must be granted through trusted Supabase SQL. See `backend/README.md`, `portal/README.md` and `admin/README.md` for setup and access boundaries.

## Legacy project areas

- `trading/` redirects away from the former HikeyFX trading workspace.
- `backend/` retains the earlier trading demo API, matching engine and execution-gateway research code. It is not the WORLDSERVA marketplace backend and must not be presented as a production brokerage or financial service.
- Earlier trading database migrations and admin data structures remain in the repository for historical compatibility.

## Product direction

Build a modular ecosystem with a shared identity, accessible design system, global service discovery, provider tools, customer workflows, secure messaging, and independently governed service modules. Internationalisation, accessibility, privacy, security and data boundaries must be considered from the beginning.

## Safety, security and legal boundaries

Payments, banking, insurance, investing, healthcare, legal services, public services and other regulated activities require appropriate licences, authorised partners, privacy controls and operational safeguards. Do not accept client funds, issue financial products, provide regulated services, or imply regulatory approval until all relevant legal and provider requirements have been met.

The current marketplace coordinates service enquiries and messages only. It does not provide payment processing, escrow, refunds, payouts, booking fulfilment guarantees or dispute resolution.

Never commit API keys, passwords, access tokens, service-role keys or other secrets. Keep privileged credentials server-side and use encrypted environment settings.

## Development and release approach

Complete and verify the platform modules before the next public deployment. Run repository tests, review database policies and migrations, perform authenticated end-to-end checks against the intended Supabase project, and test mobile and desktop layouts. Do not deploy or claim a module is live merely because its source has been committed.
