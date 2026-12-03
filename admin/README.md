# WORLDSERVA marketplace moderation

Entry point: `admin/index.html`.

The moderation console uses Supabase Auth and the WORLDSERVA moderation RPCs. It supports review of:

- Provider applications.
- Submitted service listings.

Only active members with the `owner` or `operations` role in `public.admin_memberships` can read the moderation queue or make moderation decisions. Decisions are written to `public.audit_events`. A normal authenticated member cannot grant themselves administrator access.

## Required database setup

Apply migrations `0019_worldserva_member_bootstrap.sql`, `0020_worldserva_marketplace_foundation.sql`, and `0021_worldserva_moderation.sql` in order. Apply `0022_worldserva_service_requests.sql` to enable customer enquiries and messaging.

These migration files are committed to GitHub; this repository change does not apply them to the hosted Supabase project. Confirm the hosted schema and access policies before treating the console as operational.

## Granting the first owner

After the intended owner has registered, the Supabase project owner must run the following SQL in the Supabase SQL editor, replacing the email with the exact account email:

```sql
insert into public.admin_memberships (user_id, role, is_active)
select id, 'owner', true
from auth.users
where lower(email) = lower('OWNER_EMAIL_HERE')
on conflict (user_id) do update set role='owner', is_active=true;
```

Never expose a service-role key or browser-side administrator membership write.

## Boundaries

This console does not implement identity-document review, KYC decisions, payment handling, payouts, deposits, refunds, escrow, dispute resolution, or financial account controls. Financial, healthcare, legal and other regulated services require appropriate licences and authorised partners.
