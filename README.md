# poset

**Multi-tenant AI that sells, supports, and qualifies leads across web chat, WhatsApp, and Instagram — with the same personality, the same knowledge, and the same CRM.**

poset is a production B2B SaaS platform for businesses that cannot afford slow, inconsistent, or after-hours customer communication. It is not a generic chatbot wrapper. It is a **sales-stage-aware agent** grounded in a private knowledge base, scored against a real funnel, and deployed behind the same operational controls you would expect from a payments or communications company: tenant isolation, signed webhooks, plan enforcement, queues with a dead-letter path, and deploy-time health rollback.

| Surface | Stack | Role |
|---|---|---|
| Dashboard | React 19 · Vite · Tailwind 4 · Zustand · TanStack Query | Operator console, CRM, inbox, billing, visual automations |
| API | Node.js 20 · Express 4 · Zod · Pino | Canonical `/api/v1` with legacy `/api` deprecation headers |
| Data | PostgreSQL 15 + pgvector · Supabase Auth · RLS | Tenants, bots, conversations, embeddings, billing |
| Jobs | BullMQ · Redis | Knowledge ingest, inbound webhooks, automations, usage reset, reports |
| Channels | Meta Cloud API · embeddable widget | WhatsApp, Instagram DMs, branded site chat |
| Intelligence | OpenRouter · confidence-tiered RAG | Intent, strategy, generation, lead scoring |
| Money | Razorpay | Subscriptions, plan entitlements, usage meters |
| Ops | GitHub Actions · Docker · Sentry · OpenTelemetry · k6 | CI gate, blue-green deploy, traces, load profiles |

API version: **2.0.0**. Runtime: **Node.js 20+**. License: proprietary (ISC placeholder in `package.json` until published).

---

## Why this exists

Businesses lose conversations — and therefore revenue — because customers arrive on three channels, expect an instant reply, and get three different answers (or none). Support tools answer tickets. Chat widgets answer FAQs. WhatsApp tools blast templates. None of them run a **sales funnel inside the conversation**.

poset treats every inbound message as a revenue event:

1. Classify what the buyer is doing.
2. Advance (never rewind) their stage in the funnel.
3. Retrieve only knowledge the bot actually owns.
4. Speak in a strategy that matches that stage.
5. Score the lead. Hand off to a human when it is real.

That loop is the product. Everything else — widget, Meta webhooks, CRM, automations, billing — exists so the loop can run in production, for many tenants, without leaking data or hallucinating prices.

---

## Product surface

| Capability | What operators get |
|---|---|
| **Unified inbox** | One thread per contact across widget, WhatsApp, and Instagram, with real-time updates |
| **Knowledge training** | PDF, DOCX, and URL ingest → chunk → embed → pgvector, scoped per bot |
| **Sales agent** | Intent + stage machine + strategy prompts + lead score 0–100 |
| **Human handoff** | Score ≥ 80 (or workspace rules) fires in-app and email alerts |
| **Automations** | Growth+ rules: `onLeadScoreIncreased`, `onSalesStageUpdated`, `onNewMessage` → Slack, email, webhook |
| **CRM** | Leads, contacts, conversation history, notes, stage |
| **Billing** | Starter / Growth / Scale via Razorpay; conversation and feature limits at the API layer |
| **Reports** | Monthly analytics PDF; Scale plan uses a stronger OpenRouter model for narrative |
| **Security** | JWT + workspace scope + optional TOTP MFA, audit logs, API key rotation |
| **Public site** | Landing, pricing, legal, migration guides, embeddable widget |

Plans (from product spec): **Starter** (core chat + knowledge), **Growth** (lead scoring, automations, extra seats), **Scale** (webhooks, API, stronger models, white-label-oriented limits). Entitlements are enforced in `planGuard` and `usageGuard`, not only in the UI.

---

## What is actually innovative

Most “AI support” products do retrieval-augmented generation and stop. poset’s agent is a **composed control system**. Each piece is independently testable and wired into the same `runAIPipeline` used by dashboard chat, the public widget, and both social channels.

### 1. Confidence-tiered RAG (anti-hallucination)

Retrieval is not “top-k or nothing.” Cosine similarity against bot-scoped embeddings (`match_embeddings` RPC) is mapped to a **confidence tier**, and the prompt *and* sampling temperature change with it:

| Tier | Threshold | Behaviour |
|---|---|---|
| `HIGH_CONFIDENCE` | similarity ≥ 0.80 **and** ≥ 2 chunks | Knowledge is injected as authoritative fact. Temperature `0.2`. |
| `MEDIUM_CONFIDENCE` | similarity ≥ 0.65 | Soft framing: use context, do not invent. Temperature `0.35`. |
| `NO_CONTEXT` | below that | No knowledge injection. Deterministic fallback / escalate. Temperature `0.1`. |

This is the difference between a bot that “sounds smart” and a bot that **refuses to quote a price it did not retrieve**. A golden-set evaluation harness in `server/services/ai/evaluation.js` regression-tests pricing, features, and out-of-scope questions against expected keywords, forbidden phrases, and expected tiers.

### 2. Sales stage machine that only moves forward

Conversations carry `sales_stage`: `awareness → interest → consideration → intent → purchase`. Intent maps to a target stage; **stages never regress**. An objection holds the stage and switches strategy. Support and off-topic do not pollute the funnel. Strategy prompts are a `(intent, stage)` lookup — greeting at awareness is not the same reply as price_check at consideration.

### 3. One pipeline, three channels

`runAIPipeline` in `server/routes/message.js` is the single brain:

```
inbound text
    → sanitise + prompt-injection gate
    → classifyIntent (structured JSON, temp 0.1)
    → routeStrategy (stage + prompt suffix)
    → guardrails + conversation summary (parallel)
    → ragQuery (pgvector + tiered prompt + plan-resolved model)
    → detect contact info
    → calculateScore (plan-gated)
    → maybe handoff + automation triggers
```

Widget, WhatsApp, and Instagram do not fork this logic. They differ only in **ingress, identity, and egress** (24-hour WhatsApp window, Meta signatures, opt-out, widget API key).

### 4. Guardrails that outrank the knowledge base

Workspace `never / always / escalate` constraints are injected **before** retrieved chunks so a tenant can forbid quotes, medical advice, or competitor bashing without retraining documents. Guardrails are Redis-cached (5-minute TTL) with an in-memory fallback.

### 5. Long-thread memory without stuffing the window

Recent messages stay in the prompt; older context is compressed via `conversationSummary`. That keeps WhatsApp-length replies coherent without paying for unbounded history.

### 6. Production ingress, not “await LLM in the webhook”

Meta posts are verified, deduplicated, sanitised, and **queued**. Ingress uses BullMQ (`incoming-webhook-ingress`) with exponential backoff (8 attempts) and a dedicated **dead-letter queue**. Non-retryable failures (bad signature, missing integration, prompt injection, usage exceeded) are classified so they do not burn retries. WhatsApp STOP/opt-out is first-class.

### 7. Multi-tenant by construction

Every query is workspace-scoped. Auth is Supabase JWT, then `x-workspace-id`, then membership/role. Embeddings match on `bot_id`. Plan limits sit in middleware. Service-role usage is audited. This is not a single-tenant app with a `tenant_id` column added later.

---

## Architecture

```
                         ┌──────────── users / Meta / widgets ────────────┐
                         │                                                │
                    Cloudflare CDN / DDoS                                 │
                         │                                                │
         ┌───────────────┼────────────────┬───────────────────────────────┤
         │               │                │                               │
   React dashboard   widget.js      Meta webhooks                    Razorpay
   (Cloudflare Pages)  <50KB-class   WhatsApp / Instagram              webhooks
         │               │                │                               │
         └───────────────┴────────────────┴───────────────────────────────┘
                                         │ HTTPS
                         ┌───────────────▼────────────────┐
                         │     poset API (OCI · Docker)    │
                         │  Helmet · CSRF · rate limits    │
                         │  Zod · sanitiser · request IDs  │
                         │                                 │
                         │  /api/v1  (canonical)           │
                         │  /api     (deprecated, same)    │
                         │                                 │
                         │  AI pipeline · RAG · scoring    │
                         │  BullMQ workers                 │
                         └───────┬───────────────┬─────────┘
                                 │               │
                    ┌────────────▼───┐     ┌─────▼──────────┐
                    │ Supabase        │     │ Redis           │
                    │ Postgres+vector │     │ queues, RL,     │
                    │ Auth, Storage,  │     │ guardrail cache │
                    │ RLS             │     └────────────────┘
                    └────────┬────────┘
                             │
              OpenRouter · OpenAI embeddings · Resend · Sentry · Twilio MFA
```

### Request path (API)

1. Pino request log + correlation ID  
2. Security audit logger  
3. Input sanitisation  
4. Helmet (CSP, HSTS, nosniff in production)  
5. CORS (`ALLOWED_ORIGIN` in production)  
6. JSON body (50kb) with `rawBody` retained for signature verification  
7. Compression  
8. Unthrottled `/health*`  
9. Global + public rate limits (Redis-backed when available)  
10. Production CSRF on mutating routes  
11. Route: JWT / bot API key / webhook signature  
12. Workspace + plan + usage guards  
13. Zod schemas  
14. Handler → structured `AppError` → global error handler  

### Data path (knowledge)

Upload or URL crawl → parse (PDF / DOCX / HTML) → recursive chunk (512 / 64 overlap in spec) → `text-embedding-3-small` batches → `embeddings` rows → HNSW similarity at query time, **always filtered by `bot_id`**.

---

## Repository layout

```text
poset/
├── client/                 React dashboard, landing, widget source
│   ├── src/pages/          Auth, inbox, CRM, training, automations, billing
│   └── widget/             Vanilla JS embed (built separately)
├── server/                 Express API, workers, tests
│   ├── routes/             HTTP surface (v1)
│   ├── services/ai/        Intent, RAG, strategy, scoring, eval, guardrails
│   ├── services/embedding/ Chunk, embed, ingest
│   ├── services/whatsapp/  Router, sender, 24h window, opt-out
│   ├── services/instagram/ Router, sender
│   ├── services/webhooks/  Ingress queue, processor, retry telemetry
│   ├── services/automation/Triggers, notifications, audit
│   ├── workers/            Knowledge, actions, usage reset, reports, webhooks
│   ├── middleware/         Auth, MFA, CSRF, plans, usage, metrics
│   ├── runbooks/           Incidents: DB, Redis, LLM, webhooks, security
│   └── tests/              unit · integration · e2e · k6 load
├── .github/workflows/      CI, backend deploy, Cloudflare Pages
├── docs/DEPLOYMENT.md      Blue-green + rollback
├── docker-compose.yml      API + Redis
├── Dockerfile              Multi-stage, non-root, dumb-init, HEALTHCHECK
└── POSET Project Documentation/  PRD, SDD, schema, API, runbooks
```

---

## Getting started

### Prerequisites

- Node.js **20+** and npm **10+**
- A [Supabase](https://supabase.com) project (Postgres + Auth + pgvector)
- Redis (local Docker or Upstash) for queues, rate limits, and monthly usage reset
- OpenRouter API key (canonical LLM gateway; required at process start)
- Optional: Meta app credentials, Razorpay, Resend, Sentry, Twilio (SMS MFA)

### Install

```bash
cd server && npm ci
cd ../client && npm ci
```

Or from the Makefile: `make install`.

### Configure

```bash
# Windows cmd
copy server\.env.example server\.env
copy client\.env.example client\.env

# Unix
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Minimum backend variables: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENROUTER_API_KEY`, `CREDENTIAL_ENCRYPTION_KEY`. See `server/.env.example` for WhatsApp, Instagram, billing, Redis, and observability.

Startup **fails closed** in production if the Zod env schema does not pass. Tests may continue with warnings.

### Run

```bash
# API — http://localhost:5000
cd server && npm run dev

# Dashboard — http://localhost:5173
cd client && npm run dev
```

Docker (API + Redis with AOF persistence):

```bash
docker compose up --build
```

Redis is published on host **6380** to avoid clashing with a local Redis on 6379.

### Health

| Endpoint | Purpose |
|---|---|
| `GET /` | Service identity (`poset API` v2) |
| `GET /health/live` | Liveness, no I/O (k8s / Docker HEALTHCHECK) |
| `GET /health/ready` | Readiness: database probe |
| `GET /health` | Aggregated health payload |
| `GET /health/metrics` | Process + in-process HTTP/AI/DB metrics |
| `GET /metrics` | Scrape-friendly metrics snapshot |
| `GET /api-docs` | Swagger UI (off in production unless `ENABLE_API_DOCS=true`) |

Interactive API: [http://localhost:5000/api-docs](http://localhost:5000/api-docs) in development.

---

## API contract

Canonical prefix: **`/api/v1`**. Legacy **`/api`** mounts the same router with deprecation headers so existing widgets and integrations do not break.

| Area | Prefix | Auth |
|---|---|---|
| Auth / MFA | `/auth`, `/auth/mfa` | Public + JWT |
| Workspaces | `/workspaces` | JWT |
| Bots | `/bots` | JWT + workspace |
| Messages | `/message` | JWT or bot API key |
| Knowledge | `/knowledge` | JWT + workspace |
| Widget | `/widget` | Public, bot key, tighter rate limit |
| Webhooks | `/webhooks` | Meta signature + verify token |
| Integrations | `/integrations` | JWT |
| Inbox / CRM | `/conversations`, `/leads`, `/dashboard` | JWT |
| Automation | `/automation` | JWT, Growth+ |
| Billing | `/billing` | JWT + Razorpay signature on webhook |
| Reports / audit | `/reports`, `/audit-logs` | JWT |
| Public | `/public` | Public limiter |

Auth headers: `Authorization: Bearer <supabase_jwt>`, `x-workspace-id`, `x-bot-api-key`.

---

## Channels

### Website widget

Vanilla JS loader (`client/widget`) injects a runtime from the API origin. Operators paste a script tag with `data-bot-key`. The widget talks to `/api/v1/widget` and reuses `runAIPipeline`. Bundle is framework-free so customer sites do not inherit React.

### WhatsApp

Meta Cloud API → signature (`X-Hub-Signature-256`) → workspace routing by `phone_number_id` → opt-out / 24-hour session window → same AI pipeline → Meta send. Dedup keys prevent double replies on Meta retries.

### Instagram

Parallel path: Instagram account id routing, dedicated sender, same sanitisation and pipeline.

---

## Security model

poset is designed as if tenants are adversaries of each other.

- **Identity**: Supabase Auth JWTs verified on every protected route; MFA (TOTP via `otplib`, optional SMS via Twilio) can gate the dashboard.
- **Tenancy**: `requireWorkspace` + membership roles; PostgREST filters hardened against `.or()` injection.
- **Data plane**: RLS on Postgres; bot-scoped vector search; encrypted integration credentials (`CREDENTIAL_ENCRYPTION_KEY`).
- **Inbound**: webhook HMAC, replay/dedup, 50kb bodies, XSS sanitisation, prompt-injection pattern blocking on persona and message text.
- **Outbound**: Helmet CSP/HSTS in production, CORS allowlist, production CSRF.
- **Abuse**: Redis rate limits (disableable), plan and monthly conversation usage guards.
- **Keys**: bot API key rotation with audit events; old key invalid immediately.
- **Supply chain**: multi-stage Docker image, non-root `node` user, npm stripped from the final image, `npm audit` in CI (high, non-blocking warn).
- **Observability of abuse**: security audit middleware + structured logs with request IDs.

Treat `SUPABASE_SERVICE_ROLE_KEY` as production-secret. It bypasses RLS; call sites are documented in `server/docs/SERVICE_ROLE_AUDIT.md`.

---

## Reliability and operations

| Concern | How it is handled |
|---|---|
| Process signals | `dumb-init` as PID 1; Sentry flush on shutdown |
| Deploy | CI must pass; deploy to OCI Docker; **blue-green** on :5000 / :5001; `/health/live` probe; automatic rollback |
| Frontend | Cloudflare Pages on `client/**` changes |
| Queues | 5 attempts (knowledge/actions), 8 (ingress), exponential backoff, DLQ |
| LLM outage | Runbook `server/runbooks/LLM_OUTAGE.md`; usage tracker + metrics |
| Redis | Rate limit and cache degrade; monthly usage reset **does not** run without Redis |
| Incidents | Runbooks for database, Redis, webhooks, security, disaster recovery |
| Errors | Sentry + Pino JSON; OpenTelemetry auto-instrumentation (HTTP, Express, pg, Redis) |
| Load | k6: smoke, widget chat, WhatsApp webhooks, dashboard stats |

Makefile targets: `make test`, `make test-coverage`, `make lint`, `make load-test`, `make docker-up`, `make deploy-blue-green`, `make health-check`.

---

## Testing and quality gates

The backend is not “a few happy-path tests.” Coverage thresholds in `server/vitest.config.js` are **80%** statements, branches, functions, and lines.

```bash
cd server
npm test                  # full Vitest run
npm run test:unit
npm run test:integration
npm run test:e2e
npm run test:e2e:containers   # Testcontainers Postgres + Redis
npm run test:coverage:full
npm run lint
npm run load:smoke
```

```bash
cd client
npm test                  # Vitest + Testing Library
npm run build
npm run build:widget
```

CI (`.github/workflows/ci.yml`) on every PR and push to `main`:

1. Backend lint + tests (Node 20, secrets required on `main`, mocks allowed on PRs)  
2. Frontend build + tests  
3. Docker image build + size warning if > 500MB  
4. **CI Gate** job — the single required check for branch protection  

Deploy (`.github/workflows/deploy.yml`) runs only after CI succeeds on `main`, with deploy concurrency `cancel-in-progress: false`.

---

## Configuration map

| File | Audience |
|---|---|
| `server/.env.example` | API, workers, integrations, observability |
| `client/.env.example` | Vite public keys, Razorpay key id, support URLs |
| `.env.example` | Root template |

Never commit filled `.env` files. Rotate `CREDENTIAL_ENCRYPTION_KEY` with `scripts/rotate-credentials.js` when you must.

---

## Documentation map

This README is the engineering front door. Deep specs live beside the code:

| Document | Contents |
|---|---|
| [`POSET Project Documentation/Poset_ARCHITECTURE.md`](POSET%20Project%20Documentation/Poset_ARCHITECTURE.md) | Production topology, WhatsApp data flow, CI/CD |
| [`POSET Project Documentation/Poset_PRD.md`](POSET%20Project%20Documentation/Poset_PRD.md) | Problem, market, plans, product requirements |
| [`POSET Project Documentation/Poset_DATABASE_SCHEMA.md`](POSET%20Project%20Documentation/Poset_DATABASE_SCHEMA.md) | Tables, RLS intent, ER |
| [`POSET Project Documentation/Poset_API_DOCS.md`](POSET%20Project%20Documentation/Poset_API_DOCS.md) | HTTP contract narrative |
| [`POSET Project Documentation/Poset_SDD_TDD.md`](POSET%20Project%20Documentation/Poset_SDD_TDD.md) | Design + test design for the agent |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Blue-green, secrets, rollback |
| [`PRODUCTION_CHECKLIST.md`](PRODUCTION_CHECKLIST.md) | Launch gate, verified against current code |
| [`server/runbooks/`](server/runbooks/) | On-call procedures |
| [`Poset-monitoring-observability-setup.md`](Poset-monitoring-observability-setup.md) | Metrics and alerting wiring |

---

## Design principles (non-negotiable)

1. **The model does not own the truth.** The knowledge base and guardrails do. Low similarity means escalate, not improvise.
2. **The funnel is state, not vibes.** Stages are stored, monotonic, and testable.
3. **Channels are adapters.** If a feature only works on WhatsApp, it is a bug unless it is a Meta protocol constraint.
4. **Tenants never share vectors, logs of other tenants’ PII, or rate-limit budgets.**
5. **Fail closed on auth, signatures, and missing production env.** Fail open only where documented (optional Redis in local dev).
6. **Async work has a queue, retries, and a DLQ.** Webhooks must ACK fast.
7. **Plan limits are server-side.** The UI is a hint; `planGuard` is the law.
8. **Observability is a feature.** If you cannot see confidence tier, similarity, and request id on a bad reply, you cannot operate this product.

---

## Status

The platform is past greenfield: CI, Docker, health probes, Sentry, structured logs, MFA, billing webhooks, channel ingress with DLQ, RAG evaluation, and production runbooks are in-tree. Remaining work is operational maturity (secret completeness on the deploy host, coverage of the last edge paths, and launch checklist sign-off) — see `PRODUCTION_CHECKLIST.md` and `PRODUCTION_ROADMAP.md`.

Built as a product, not a demo: one pipeline, three channels, a real funnel, and production controls around it.
