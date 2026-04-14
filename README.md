# Velora

Velora is a multi-tenant SaaS platform for AI customer support and sales automation across web chat, WhatsApp, and Instagram.

This repository contains:
- A Node.js/Express backend API
- A React/Vite dashboard frontend
- Background workers (BullMQ)
- Supabase-backed multi-tenant data model with RLS

## Repository Structure

```text
velora/
	client/                    # React dashboard (Vite)
	server/                    # API, workers, tests
	VELORA Project Documentation/
	PRODUCTION_CHECKLIST.md
	PRODUCTION_ROADMAP.md
```

## Core Capabilities

- Multi-tenant auth and workspace isolation
- Bot management, knowledge ingestion, and RAG pipeline
- Intent classification and lead scoring
- Web widget messaging and channel integrations
- WhatsApp and Instagram webhook handling
- Automation triggers and workflow execution
- Structured logging with request correlation IDs
- Health checks and runtime metrics endpoint

## Prerequisites

- Node.js 20+
- npm 10+
- Supabase project (URL + keys)
- Redis (recommended for queue workers)

## Quick Start (Local Development)

1) Install dependencies

```bash
cd server
npm install

cd ../client
npm install
```

2) Configure environment files

```bash
# from repository root
copy .env.example server\.env
copy client\.env.example client\.env
```

If you are not using Windows cmd, create files manually:
- server/.env from server/.env.example
- client/.env from client/.env.example

3) Start backend

```bash
cd server
npm run dev
```

4) Start frontend

```bash
cd client
npm run dev
```

5) Open app

- Frontend: http://localhost:5173
- Backend: http://localhost:5000

## Health and Operations Endpoints

- GET / -> basic service health
- GET /health -> service health payload
- GET /health/live -> liveness probe
- GET /health/ready -> readiness probe (database check)
- GET /health/metrics -> runtime HTTP and latency metrics

## Testing and Quality

Run from server directory:

```bash
npm test
npm run test:coverage
npm run test:unit
npm run test:integration
npm run test:e2e
npm run lint
```

Notes:
- The test suite includes unit, integration, and e2e flows.
- Coverage reports are generated under server/coverage.

## Security and Reliability Highlights

- Row-level security and workspace-scoped queries
- Webhook signature verification for external channels
- Request correlation IDs in logs
- Global error handling with structured API errors
- Rate limits and plan usage guards

## Environment Variables

Main backend configuration lives in:
- server/.env.example

Main frontend configuration lives in:
- client/.env.example

Repository-level template:
- .env.example

## Key Documentation

- Production checklist: PRODUCTION_CHECKLIST.md
- Production roadmap: PRODUCTION_ROADMAP.md
- Live project progress: server/PROGRESS.md
- WhatsApp integration notes: WHATSAPP_BUILD_COMPLETE.md
- Product and architecture docs: VELORA Project Documentation/

## Deployment Guidance

Recommended release flow:

1. Lint and full test suite pass
2. Coverage reviewed
3. Health endpoints validated on staging
4. Webhook integrations tested in staging
5. Production checklist updated before go/no-go decision

## Current Focus

Production hardening is active, with focus on:
- Operational observability
- Security hardening
- CI/CD and deployment maturity
- Closing remaining production checklist blockers