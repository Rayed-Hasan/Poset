# Velora — Tech Stack

| Field | Detail |
|---|---|
| Version | 1.0 |
| Last Updated | 2025 |

---

## 1. Overview

Velora is a multi-tenant B2B SaaS platform. The stack is chosen for speed of development, cost-efficiency at early scale, and a clear upgrade path as the business grows.

---

## 2. Frontend

| Layer | Technology | Version | Justification |
|---|---|---|---|
| Framework | React | 19.x | Industry standard, large ecosystem |
| Build Tool | Vite | 5.x | Fast HMR, ES module native |
| Styling | TailwindCSS | 3.x | Utility-first, rapid UI development |
| State Management | Zustand | 4.x | Lightweight, no boilerplate |
| Server State / Cache | TanStack Query | 5.x | API caching, background refetch |
| Routing | React Router | 6.x | SPA routing with lazy loading |
| Forms | React Hook Form + Zod | latest | Performant validation |
| Charts / Analytics | Recharts | 2.x | Lightweight, composable |
| Icons | Lucide React | latest | Consistent icon set |
| UI Components | shadcn/ui | latest | Accessible, customizable |
| HTTP Client | Axios | 1.x | Interceptors, error handling |
| WebSocket | Native WebSocket / Socket.io-client | — | Real-time inbox |

### 2.1 Embeddable Widget (Separate Bundle)

| Technology | Detail |
|---|---|
| Vanilla JS | No framework dependency — keeps bundle small |
| Bundle target | < 50KB gzipped |
| Delivery | Cloudflare CDN |
| Communication | REST POST to `/api/message` |

---

## 3. Backend

| Layer | Technology | Version | Justification |
|---|---|---|---|
| Runtime | Node.js | 20.x LTS | JavaScript throughout, large ecosystem |
| Framework | Express | 4.x | Minimal, flexible, well-understood |
| Language | JavaScript (ESM) | ES2022+ | Consistent with frontend |
| API Design | REST (OpenAPI 3.0) | — | Widely understood, easy to document |
| Real-time | Socket.io | 4.x | WebSocket with fallback |
| Job Queue | BullMQ + Redis | — | Async workflow execution, embedding jobs |
| Validation | Zod | 3.x | Runtime type safety |
| Auth Middleware | Supabase JWT verification | — | Validates tokens from Supabase Auth |
| MFA | otplib | latest | Custom TOTP implementation |
| Redis Client | ioredis | latest | Redis connection management |
| Error Tracking | Sentry | latest | Frontend + backend error capture |
| Logging | Pino | latest | Structured JSON logs |

---

## 4. AI / ML Layer

| Component | Technology | Detail |
|---|---|---|
| LLM Gateway | OpenRouter API | Model-agnostic. Default: `openai/gpt-4o-mini` |
| Primary Model | GPT-4o-mini | Cost-efficient, fast, good reasoning |
| Scale Report Model | Claude Sonnet 3.5 | Executive analysis for Scale plan monthly reports |
| Intent Classifier | GPT-4o-mini (structured JSON output) | Classifies message intent in same API call |
| Embedding Model | OpenAI `text-embedding-3-small` | 1536 dimensions |
| Vector Search | Supabase pgvector (HNSW index) | Semantic similarity retrieval |
| RAG Strategy | Confidence-tiered (HIGH/MEDIUM/NONE) | Context injection based on similarity scores |
| Chunking | Recursive text splitter | 512 tokens, 64 token overlap |

### 4.1 AI Sales Agent Logic Stack

```
Inbound WhatsApp message
        ↓
Intent Classification (LLM call → JSON)
        ↓
Sales Stage Lookup (Supabase — conversations.sales_stage)
        ↓
Strategy Router (maps intent + stage → prompt template)
        ↓
RAG Retrieval (pgvector similarity search scoped to bot)
        ↓
LLM Generation (strategy prompt + context + history)
        ↓
Lead Scoring Update (Supabase — leads.score)
        ↓
Handoff Check (score ≥ 80 → notify human)
        ↓
Response sent via Meta WhatsApp Cloud API
```

---

## 5. Database

| Component | Technology | Detail |
|---|---|---|
| Primary Database | Supabase (PostgreSQL 15) | Managed, RLS support |
| Vector Extension | pgvector | Embedding storage and similarity search |
| Auth | Supabase Auth | JWT, OAuth (Google), session management |
| File Storage | Supabase Storage | Knowledge base documents |
| Cache | Redis / Upstash | Session cache, rate limiting, BullMQ backend |

---

## 6. Infrastructure & DevOps

| Component | Technology | Detail |
|---|---|---|
| Hosting — Backend | Oracle Cloud (OCI) | Container/VM-based, auto-deploy from GitHub |
| Hosting — Frontend | Cloudflare | Edge-optimized React hosting |
| CDN | Cloudflare | Widget JS delivery, DDoS protection |
| Domain / DNS | Cloudflare DNS | — |
| CI/CD | GitHub Actions | Lint → Test → Build → Deploy pipeline with health-check rollback |
| Container | Docker | Multi-stage build, `dumb-init` PID 1, `USER node`, HEALTHCHECK |
| Secrets Management | Oracle env vars / OCI Vault | Never committed to repo |
| Monitoring | Betterstack / UptimeRobot | Uptime monitoring, alerting |
| Error Tracking | Sentry | Frontend + backend error capture |
| Logging | Pino + Betterstack Logs | Structured JSON logs |

---

## 7. Messaging / Integrations

| Integration | Technology | Detail |
|---|---|---|
| WhatsApp | Meta WhatsApp Cloud API | Inbound webhook + outbound API, BYOWA model |
| Instagram | Meta Instagram Graph API | Full DM support with AI responses |
| Email Notifications | Resend / SendGrid | Transactional emails |
| Payments | Razorpay | Orders API, webhook verification, INR billing |
| Analytics (internal) | Custom + Recharts | Dashboard metrics from Supabase queries |

---

## 8. Development Environment

| Tool | Purpose |
|---|---|
| Node.js 20 LTS | Runtime |
| pnpm | Fast package manager |
| ESLint + Prettier | Linting and formatting |
| Husky + lint-staged | Pre-commit hooks |
| Vitest | Unit testing |
| Supertest | API integration testing |
| Playwright | E2E testing |
| Docker Compose | Local Supabase + Redis |

---

## 9. Upgrade Path

| Current (v1) | Upgrade Trigger | Future Option |
|---|---|---|
| OpenRouter / GPT-4o-mini | Cost pressure or capability need | Fine-tuned open-source model |
| Supabase pgvector | >10M embeddings, performance degradation | Dedicated Qdrant or Weaviate cluster |
| Redis (Upstash) | High queue volume | Self-hosted Redis on dedicated instance |
| Oracle Cloud (OCI) | ₹10L MRR+ | AWS ECS / Kubernetes |
| Single-region | Latency complaints from specific regions | Multi-region Supabase + CDN routing |

---

## 10. Security Standards

| Area | Standard |
|---|---|
| Auth tokens | JWT, 1h expiry, 30d refresh rotation |
| Data at rest | AES-256 (Supabase default) |
| Data in transit | TLS 1.3 |
| API rate limiting | 100/min (Starter), 500/min (Growth), 2000/min (Pro) |
| Input validation | Zod on all request bodies |
| SQL injection | Parameterized queries via Supabase client |
| XSS | React escaping + CSP headers |
| Secrets | Never in code — environment variables only |
