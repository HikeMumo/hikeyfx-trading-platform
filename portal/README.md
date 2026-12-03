# WORLDSERVA member workspace

Entry point: `portal/index.html`.

The member workspace uses Supabase Auth and the WORLDSERVA marketplace tables. It currently supports:

- Authenticated member access and sign-out.
- Viewing published provider services.
- Viewing a member's own service requests.
- Private messages between the customer and the assigned provider.
- Cancelling a request while it is new or accepted.

## Required database setup

Apply the migrations in order:

1. `0019_worldserva_member_bootstrap.sql`
2. `0020_worldserva_marketplace_foundation.sql`
3. `0021_worldserva_moderation.sql`
4. `0022_worldserva_service_requests.sql`

The migration files are committed to GitHub, but this repository change does not apply them to the hosted Supabase project. Until the project owner applies and verifies them, the live member workflows may report that the database is unavailable.

## Boundaries

The workspace currently coordinates enquiries and messages. It does not process payments, hold funds, provide escrow, guarantee fulfilment, perform identity verification, or resolve disputes. Do not collect payment credentials or identity documents through this page.
