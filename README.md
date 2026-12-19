# Primyst Ops Agent

Business-operations agent prototype for **Primyst Wholesale**.

## Phase 1 — database foundation

- PostgreSQL/Neon
- Drizzle ORM
- Initial SQL migration
- Realistic wholesale seed data
- Deliberate operational edge cases

### Seed scenarios

- partially paid order
- paid order
- overdue invoice
- low-stock product
- out-of-stock product
- pending approval
- in-transit delivery
- customer close to credit limit

## Local setup

Copy `.env.example` to `.env.local` and set `DATABASE_URL`.

```bash
npm install
npm run db:migrate
npm run db:seed
```

The agent will later access this data only through controlled server-side tools. No model receives direct database access.


## Agent layer

The operations agent uses Vercel AI SDK with AI Gateway and only receives approved, server-side business tools. The model has no direct database access and the current agent is read-only.

Local AI testing requires `AI_GATEWAY_API_KEY`. A Vercel deployment can use Vercel OIDC instead.
