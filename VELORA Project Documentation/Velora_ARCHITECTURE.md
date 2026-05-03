# Velora — Architecture Diagram

---

## 1. Production Architecture

```
                        ┌─────────────────────────────────┐
                        │         INTERNET / USERS         │
                        └──────────────┬──────────────────┘
                                       │
                          ┌────────────┴────────────┐
                          │       Cloudflare         │
                          │   CDN + DDoS Protection  │
                          └────────────┬────────────┘
                                       │
              ┌────────────────────────┼──────────────────────┐
              │                        │                       │
    ┌─────────▼──────┐      ┌──────────▼────────┐   ┌────────▼───────┐
    │  Vercel         │      │  Widget CDN       │   │  Meta Webhook  │
    │  React SPA      │      │  widget.min.js    │   │  (incoming WA) │
    │  (dashboard)    │      │  < 50KB gzipped   │   │                │
    └─────────┬──────┘      └──────────┬────────┘   └────────┬───────┘
              │                        │                       │
              └────────────────────────┼───────────────────────┘
                                       │  HTTPS / WSS
                          ┌────────────▼────────────┐
                          │    Oracle Cloud (OCI)    │
                          │   Node.js + Express API  │
                          │                          │
                          │  ┌──────────────────────┐│
                          │  │   Auth Middleware     ││
                          │  │   Rate Limiter        ││
                          │  │   Request Validator   ││
                          │  └──────────────────────┘│
                          │                          │
                          │  ┌──────────────────────┐│
                          │  │   REST API Routes    ││
                          │  │   WebSocket (inbox)  ││
                          │  │   Webhook Handler    ││
                          │  └──────────────────────┘│
                          │                          │
                          │  ┌──────────────────────┐│
                          │  │   AI Pipeline        ││
                          │  │   Intent Classify    ││
                          │  │   RAG Retrieval      ││
                          │  │   Strategy Router    ││
                          │  │   Lead Scorer        ││
                          │  └──────────────────────┘│
                          │                          │
                          │  ┌──────────────────────┐│
                          │  │   BullMQ Workers     ││
                          │  │   Doc Processing     ││
                          │  │   Workflow Engine    ││
                          │  └──────────────────────┘│
                          └──┬───────────┬───────────┘
                             │           │
              ┌──────────────┘           └─────────────────┐
              │                                             │
    ┌─────────▼──────┐                          ┌──────────▼────────┐
    │   Supabase      │                          │   Redis (Upstash) │
    │                 │                          │                   │
    │  PostgreSQL     │                          │  BullMQ backend   │
    │  pgvector       │                          │  Rate limit store │
    │  Auth           │                          │  Session cache    │
    │  Storage        │                          └───────────────────┘
    │  RLS Policies   │
    └─────────────────┘
              │
    ┌─────────▼──────────────────────────────────────────────────┐
    │                   EXTERNAL SERVICES                         │
    │                                                             │
    │  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐  │
    │  │  OpenRouter  │  │  Meta Cloud  │  │   Razorpay       │  │
    │  │  LLM API     │  │  WhatsApp API│  │  Subscriptions   │  │
    │  └─────────────┘  └──────────────┘  └──────────────────┘  │
    │                                                             │
    │  ┌─────────────┐  ┌──────────────┐                         │
    │  │   Resend     │  │   Sentry     │                         │
    │  │  Transact.   │  │  Error track │                         │
    │  │  Email       │  └──────────────┘                         │
    │  └─────────────┘                                            │
    └─────────────────────────────────────────────────────────────┘
```

---

## 2. WhatsApp AI Sales Agent — Data Flow

```
Customer (WhatsApp)
        │
        │  Message text
        ▼
Meta Cloud API
        │
        │  POST webhook
        ▼
/api/webhooks/whatsapp
        │
        ├─ Verify X-Hub-Signature-256
        ├─ Extract phone_number_id + message
        │
        ▼
Workspace Router
        │
        ├─ Lookup integrations WHERE meta_phone_number_id = X
        ├─ Get workspace_id + bot_id
        │
        ▼
Intent Classifier (LLM call)
        │
        ├─ Returns: { intent, confidence, signals }
        │
        ▼
Sales Stage Machine
        │
        ├─ Current stage from conversations.sales_stage
        ├─ Apply transition rules
        ├─ New stage determined
        │
        ▼
Strategy Router
        │
        ├─ Maps (intent, stage) → strategy_prompt
        │
        ▼
RAG Retrieval (pgvector)
        │
        ├─ Embed user message
        ├─ Cosine similarity search (k=5, scoped to bot_id)
        ├─ Returns: top 5 relevant chunks
        │
        ▼
LLM Generation (OpenRouter)
        │
        ├─ system: strategy_prompt + knowledge context
        ├─ history: last 10 messages
        ├─ user: current message
        ├─ Returns: reply string
        │
        ▼
Lead Score Update
        │
        ├─ Apply scoring rubric to signals
        ├─ Update leads.score
        │
        ├─ Score ≥ 80?
        │       YES → Notify human (in-app + email)
        │       NO  → Continue
        │
        ▼
WhatsApp Reply Sender
        │
        ├─ Check 24h window
        ├─ POST to Meta Cloud API
        │
        ▼
Customer receives reply
```

---

## 3. CI/CD Pipeline

```
Developer pushes branch
        │
        ▼
GitHub PR opened
        │
        ▼
GitHub Actions — CI
  ├── ESLint (code quality)
  ├── Prettier (formatting)
  ├── Vitest (unit tests)
  ├── Supertest (API integration tests)
  └── Build check (Vite)
        │
        ▼
PR reviewed + merged to main
        │
        ▼
GitHub Actions — CD
        ├── Backend: Deploy to Oracle Cloud (container/VM)
  └── Frontend: Deploy to Vercel (edge)
        │
        ▼
Smoke tests run against staging
        │
        ▼
Production live
```
