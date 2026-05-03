# Velora — TODO & Development Task List

> **Convention:** `[ ]` = not started · `[~]` = in progress · `[x]` = done  
> Priority: 🔴 Critical · 🟠 High · 🟡 Medium · 🟢 Low

---

## Phase 1 — MVP (Month 1–3)

### 🔴 Backend — Core API

- [x] Project scaffolding: Node.js + Express + ESM setup
- [x] `.env` config: `OPENROUTER_API_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `PORT`
- [x] Supabase client initialization (`supabaseClient.js`)
- [x] UUID validation middleware
- [x] Request size limit middleware (50kb)
- [x] Global error handler middleware
- [x] 404 route handler
- [x] Health check route `GET /`
- [x] `POST /api/message` — RAG chat endpoint (complete rewrite done ✓)
- [x] Knowledge ingestion — `POST /api/knowledge/*` (auth + workspace scoped; see `routes/knowledge.js`)
- [x] `GET /api/knowledge/:botId` — list knowledge entries
- [x] `DELETE /api/knowledge/:id` — remove entry
- [x] Conversations & messages — persisted via `message` routes, widget, and webhooks (`GET/PATCH /api/conversations`, `GET .../messages`; no separate `POST /api/conversations` surface)
- [x] Lead records — created/updated by AI pipeline and CRM flows (`GET`/`PATCH /api/leads`; no standalone `POST /api/leads` in current API)
- [x] Lead listing endpoint (`GET /api/leads`)
- [x] Lead update endpoint (`PATCH /api/leads/:id`)
- [x] Input validation (Zod) on routes (ongoing coverage for new endpoints)
- [x] Rate limiting middleware (express-rate-limit)
- [x] CORS configuration (env-based origin)

### 🔴 Database — Supabase Setup

- [~] Create Supabase project
- [~] Enable pgvector extension
- [~] Run schema migrations (see `DATABASE_SCHEMA.md`)
- [~] Create RLS policies for all tables
- [~] Enable Supabase Auth
- [~] Configure Google OAuth provider
- [ ] Create Supabase Storage bucket for knowledge base files
- [x] Set up HNSW index on embeddings table
- [~] Seed test data (1 workspace, 1 bot, sample KB entries)

### 🔴 AI Layer

- [x] `getKnowledgeBase(botId)` — Supabase vector query helper
- [x] `buildMessages(message, context, history)` — prompt builder
- [x] `callOpenRouter(messages)` — LLM API call with error handling
- [x] `classifyIntent(message)` — returns JSON intent object
- [x] `buildSalesStrategy(intent, stage)` — strategy prompt selector
- [x] `updateLeadScore(conversationId, signals)` — scoring logic
- [x] `checkHandoffThreshold(score)` — triggers human alert
- [x] Embedding generation on document upload
- [x] Document chunking pipeline (recursive text splitter)
- [x] URL scraping and ingestion

### 🔴 WhatsApp Integration

- [x] Meta webhook verification (`GET /api/webhooks/whatsapp`)
- [x] Inbound message handler (`POST /api/webhooks/whatsapp`)
- [x] Workspace routing (phone_number_id → workspace + bot)
- [x] Outbound message sender (Meta Cloud API)
- [x] 24h window enforcement
- [x] STOP/opt-out keyword handler
- [ ] Template message support

### 🟠 Frontend — Auth & Onboarding

- [x] Signup page (email + Google OAuth)
- [~] Email verification page
- [x] Login page
- [x] Forgot password flow
- [x] Create workspace wizard
- [ ] Plan selection page
- [~] Billing checkout — Razorpay in codebase (`routes/billing.js`); Razorpay fully implemented
- [~] Post-signup onboarding checklist widget
- [x] Protected route wrapper (redirect to login if no session)

### 🟠 Frontend — Dashboard

- [x] Dashboard shell (sidebar nav + header)
- [x] Overview page — KPI cards
- [x] Overview page — activity feed
- [x] Inbox page — conversation list
- [x] Inbox page — conversation thread view
- [x] Inbox page — human takeover button
- [x] AI Training page — document upload
- [x] AI Training page — URL ingestion
- [x] AI Training page — FAQ editor
- [x] AI Training page — KB health indicator
- [x] CRM page — leads table with filters
- [x] CRM page — lead detail view
- [x] CRM page — status pipeline
- [x] CRM page — notes & timeline
- [x] Channels page — WhatsApp connection flow
- [x] Channels page — widget customizer + embed code
- [x] Billing page — plan display + usage meter
- [x] Billing page — invoice history
- [~] Billing page — upgrade modal
- [x] Settings page — workspace settings
- [x] Settings page — team member management
- [~] Settings page — API keys (Pro)
- [x] Settings page — danger zone (delete workspace)

### 🟠 Embeddable Widget

- [x] Vanilla JS widget scaffold
- [x] Chat bubble launcher
- [x] Chat window UI
- [x] Message send/receive loop
- [x] Typing indicator
- [x] Session persistence (localStorage visitor_id)
- [~] Widget customization (color, greeting, avatar)
- [x] Mobile responsive layout
- [ ] Bundle size optimization (< 50KB gzipped)
- [ ] CDN deployment script

---

## Phase 2 — Growth (Month 4–6)

### 🟡 Workflow Automation

- [x] Workflow data model (workflows + workflow_steps tables)
- [~] Workflow builder UI (drag-and-drop canvas)
- [~] Trigger types: keyword, intent, lead_captured, inactivity
- [~] Action types: send_message, update_lead, add_tag, send_email
- [x] Workflow execution engine (BullMQ)
- [x] Workflow logs table + UI
- [ ] Active workflow limit enforcement per plan

### 🟡 Analytics Dashboard

- [x] Bot resolution rate calculation
- [x] Avg response time calculation
- [~] Lead capture rate chart
- [~] Conversation volume over time chart
- [ ] Sales agent conversion assists metric
- [ ] Knowledge base coverage score

### 🟡 Human Handoff — Slack

- [ ] Slack OAuth integration
- [x] Notification payload on handoff request
- [ ] "Take over" command from Slack

### 🟡 Multi-language

- [ ] i18n setup (react-i18next)
- [ ] Spanish translation strings
- [ ] Portuguese translation strings

---

## Phase 3 — Scale (Month 7–10)

### 🟢 Integrations

- [x] Webhook delivery system (Scale plan)
- [x] Webhook retry logic (exponential backoff)
- [ ] Shopify product sync to knowledge base
- [ ] HubSpot lead push on capture
- [ ] Zapier trigger on new lead

### 🟢 API (Pro)

- [ ] Public API key generation + management
- [ ] API key auth middleware
- [~] API usage logging
- [ ] Public API documentation (OpenAPI spec)

---

## Infrastructure & DevOps (Ongoing)

- [~] GitHub repo setup with branch protection
- [x] GitHub Actions CI: lint → test → build
- [~] GitHub Actions CD: auto-deploy to Oracle Cloud (backend) + Vercel (frontend)
- [ ] Docker Compose for local dev (Supabase + Redis)
- [ ] Sentry integration (frontend + backend)
- [ ] Betterstack uptime monitoring
- [x] Structured logging (JSON format)
- [ ] Environment promotion: dev → staging → production

---

## Testing (Ongoing)

- [x] Unit tests: intent classifier
- [x] Unit tests: lead scoring
- [x] Unit tests: prompt builder
- [x] Integration tests: `/api/message` route
- [x] Integration tests: RLS policy isolation
- [x] Integration tests: WhatsApp webhook handler
- [x] E2E: signup → create bot → send test message
- [x] E2E: WhatsApp connection flow
- [ ] Load test: 100 concurrent conversations — smoke script `server/tests/load/smoke.k6.js` (`npm run load:smoke`, requires k6 CLI)
