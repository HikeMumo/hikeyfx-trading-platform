# WORLDSERVA — Universal Services Ecosystem

WORLDSERVA is the new public-facing identity and long-term direction of this project: a universal digital ecosystem intended to connect people, businesses, services and opportunities across many industries.

## Public website

- `index.html` is the WORLDSERVA public homepage and service-category directory.
- `assets/worldserva-mark.svg` is the new WORLDSERVA globe mark.
- Existing media and project assets are retained unless deliberately replaced in a later phase.

The service directory describes the intended scope of the ecosystem. It does not claim that every listed service is already operational. Each service must be designed, integrated, tested and released in stages.

## Existing legacy project areas

- `trading/index.html` is the earlier HikeyFX trading workspace prototype. It remains a separate legacy area while the universal platform foundation is developed.
- `portal/index.html` and `admin/index.html` are earlier static portal previews.
- `backend/` contains the earlier local demo API and matching-engine project.

These prototypes must not be represented as production-ready financial, banking, brokerage or payment services.

## Product direction

Build a modular platform with:
- A consistent account and identity foundation.
- A searchable service directory and provider profiles.
- Shared navigation and design system.
- Separate service modules with clear permissions and data boundaries.
- Secure messaging, marketplace, education, business and financial integrations as independently developed modules.
- Internationalisation and accessibility from the beginning.

## Safety, security and legal boundaries

Financial services, payments, banking, insurance, healthcare, public services and other regulated activities require the appropriate licences, authorised partners, privacy controls and operational safeguards. Do not accept client funds, issue financial products, provide regulated services, or imply regulatory approval until all relevant legal and provider requirements have been met.

Never commit API keys, passwords, access tokens, service-role keys or other secrets. Keep privileged credentials server-side and use encrypted environment settings.

## Development approach

The public homepage and authenticated member workspace now carry the WORLDSERVA identity. The workspace includes a searchable 24-area service directory and account-session handling. All listed service categories remain planned until their modules are built, integrated and tested. The former trading route now redirects to the public homepage. The old trading backend and restricted admin data model are retained as legacy code, not exposed as current WORLDSERVA services. Implement and verify service modules incrementally, with tests, accessibility checks, security review and device QA before release.

## Current WORLDSERVA marketplace foundation

The current source includes:
- `/services/`: public discovery of approved providers' published service listings.
- `/provider/`: authenticated provider profile application and private listing-draft creation.
- `/admin/`: restricted provider/listing moderation console for active owner and operations administrators.
- `/portal/`: authenticated member workspace, service directory and published-services view.

Database migrations `0019`, `0020` and `0021` establish member profile onboarding, marketplace data and moderation RPCs. They are committed but have **not** been applied to the hosted Supabase project. Apply them in order after confirming the earlier migrations are in place. The first WORLDSERVA owner must be granted through trusted Supabase SQL as described in `backend/README.md`.

The marketplace currently supports provider applications, private service drafts, review submission, moderation and public discovery. Customer enquiries, chat, booking fulfilment, payment processing, refunds, payouts and the other service-specific modules are not yet implemented. Do not describe those as operational.
