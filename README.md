# Primyst Ops Agent

Turns wholesale orders from WhatsApp, email, website and manual entry into one reviewed workflow.

## How it works

Any channel → intake inbox → AI draft order → stock and credit checks → staff review → confirmed order

The AI only drafts. Staff confirm every order.

## Stack

Next.js, PostgreSQL (Neon), Drizzle ORM, Better Auth, Vercel AI SDK with Gemini.

## Build plan

- [ ] Database schema with intake inbox
- [ ] Paste box for WhatsApp and email orders
- [ ] AI extraction and product matching
- [ ] Review and confirm screen
- [ ] Website order form
- [ ] Email forwarding
- [ ] Automatic WhatsApp intake

## Setup

1. Copy `.env.example` to `.env.local` and set `DATABASE_URL`.
2. `npm install`
3. `npx drizzle-kit generate`
4. `npm run db:migrate`
