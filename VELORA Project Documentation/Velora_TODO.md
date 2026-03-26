# Velora — TODO & Development Task List

> **Convention:** `[ ]` = not started · `[~]` = in progress · `[x]` = done  
> Priority: 🔴 Critical · 🟠 High · 🟡 Medium · 🟢 Low

---

## Phase 1 — MVP (Month 1–3)

### 🔴 Backend — Core API

- [ ] Project scaffolding: Node.js + Express + ESM setup
- [ ] `.env` config: `OPENROUTER_API_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `PORT`
- [ ] Supabase client initialization (`supabaseClient.js`)
- [ ] UUID validation middleware
- [ ] Request size limit middleware (50kb)
- [ ] Global error handler middleware
- [ ] 404 route handler
- [ ] Health check route `GET /`
- [ ] `POST /api/message` — RAG chat endpoint (complete rewrite done ✓)
- [ ] `POST /knowledge` — add knowledge base entry (auth protection needed)
- [ ] `GET /api/knowledge/:botId` — list knowledge entries
- [ ] `DELETE /api/knowledge/:id` — remove entry
- [ ] Conversation history storage (`POST /api/conversations`)
- [ ] Message storage (`POST /api/conversations/:id/messages`)
- [ ] Lead creation endpoint (`POST /api/leads`)
- [ ] Lead listing endpoint (`GET /api/leads`)
- [ ] Lead update endpoint (`PATCH /api/leads/:id`)
- [ ] Input validation (Zod) on all routes
- [ ] Rate limiting middleware (express-rate-limit)
- [ ] CORS configuration (env-based origin)

### 🔴 Database — Supabase Setup

- [ ] Create Supabase project
- [ ] Enable pgvector extension
- [ ] Run schema migrations (see `DATABASE_SCHEMA.md`)
- [ ] Create RLS policies for all tables
- [ ] Enable Supabase Auth
- [ ] Configure Google OAuth provider
- [ ] Create Supabase Storage bucket for knowledge base files
- [ ] Set up HNSW index on embeddings table
- [ ] Seed test data (1 workspace, 1 bot, sample KB entries)

### 🔴 AI Layer

- [ ] `getKnowledgeBase(botId)` — Supabase vector query helper
- [ ] `buildMessages(message, context, history)` — prompt builder
- [ ] `callOpenRouter(messages)` — LLM API call with error handling
- [ ] `classifyIntent(message)` — returns JSON intent object
- [ ] `buildSalesStrategy(intent, stage)` — strategy prompt selector
- [ ] `updateLeadScore(conversationId, signals)` — scoring logic
- [ ] `checkHandoffThreshold(score)` — triggers human alert
- [ ] Embedding generation on document upload
- [ ] Document chunking pipeline (recursive text splitter)
- [ ] URL scraping and ingestion

### 🔴 WhatsApp Integration

- [ ] Meta webhook verification (`GET /api/webhooks/whatsapp`)
- [ ] Inbound message handler (`POST /api/webhooks/whatsapp`)
- [ ] Workspace routing (phone_number_id → workspace + bot)
- [ ] Outbound message sender (Meta Cloud API)
- [ ] 24h window enforcement
- [ ] STOP/opt-out keyword handler
- [ ] Template message support

### 🟠 Frontend — Auth & Onboarding

- [ ] Signup page (email + Google OAuth)
- [ ] Email verification page
- [ ] Login page
- [ ] Forgot password flow
- [ ] Create workspace wizard
- [ ] Plan selection page
- [ ] Stripe checkout integration
- [ ] Post-signup onboarding checklist widget
- [ ] Protected route wrapper (redirect to login if no session)

### 🟠 Frontend — Dashboard

- [ ] Dashboard shell (sidebar nav + header)
- [ ] Overview page — KPI cards
- [ ] Overview page — activity feed
- [ ] Inbox page — conversation list
- [ ] Inbox page — conversation thread view
- [ ] Inbox page — human takeover button
- [ ] AI Training page — document upload
- [ ] AI Training page — URL ingestion
- [ ] AI Training page — FAQ editor
- [ ] AI Training page — KB health indicator
- [ ] CRM page — leads table with filters
- [ ] CRM page — lead detail view
- [ ] CRM page — status pipeline
- [ ] CRM page — notes & timeline
- [ ] Channels page — WhatsApp connection flow
- [ ] Channels page — widget customizer + embed code
- [ ] Billing page — plan display + usage meter
- [ ] Billing page — invoice history
- [ ] Billing page — upgrade modal
- [ ] Settings page — workspace settings
- [ ] Settings page — team member management
- [ ] Settings page — API keys (Pro)
- [ ] Settings page — danger zone (delete workspace)

### 🟠 Embeddable Widget

- [ ] Vanilla JS widget scaffold
- [ ] Chat bubble launcher
- [ ] Chat window UI
- [ ] Message send/receive loop
- [ ] Typing indicator
- [ ] Session persistence (localStorage visitor_id)
- [ ] Widget customization (color, greeting, avatar)
- [ ] Mobile responsive layout
- [ ] Bundle size optimization (< 50KB gzipped)
- [ ] CDN deployment script

---

## Phase 2 — Growth (Month 4–6)

### 🟡 Workflow Automation

- [ ] Workflow data model (workflows + workflow_steps tables)
- [ ] Workflow builder UI (drag-and-drop canvas)
- [ ] Trigger types: keyword, intent, lead_captured, inactivity
- [ ] Action types: send_message, update_lead, add_tag, send_email
- [ ] Workflow execution engine (BullMQ)
- [ ] Workflow logs table + UI
- [ ] Active workflow limit enforcement per plan

### 🟡 Analytics Dashboard

- [ ] Bot resolution rate calculation
- [ ] Avg response time calculation
- [ ] Lead capture rate chart
- [ ] Conversation volume over time chart
- [ ] Sales agent conversion assists metric
- [ ] Knowledge base coverage score

### 🟡 Human Handoff — Slack

- [ ] Slack OAuth integration
- [ ] Notification payload on handoff request
- [ ] "Take over" command from Slack

### 🟡 Multi-language

- [ ] i18n setup (react-i18next)
- [ ] Spanish translation strings
- [ ] Portuguese translation strings

---

## Phase 3 — Scale (Month 7–10)

### 🟢 Integrations

- [ ] Webhook delivery system (Pro plan)
- [ ] Webhook retry logic (exponential backoff)
- [ ] Shopify product sync to knowledge base
- [ ] HubSpot lead push on capture
- [ ] Zapier trigger on new lead

### 🟢 API (Pro)

- [ ] Public API key generation + management
- [ ] API key auth middleware
- [ ] API usage logging
- [ ] Public API documentation (OpenAPI spec)

---

## Infrastructure & DevOps (Ongoing)

- [ ] GitHub repo setup with branch protection
- [ ] GitHub Actions CI: lint → test → build
- [ ] GitHub Actions CD: auto-deploy to Railway (backend) + Vercel (frontend)
- [ ] Docker Compose for local dev (Supabase + Redis)
- [ ] Sentry integration (frontend + backend)
- [ ] Betterstack uptime monitoring
- [ ] Structured logging (JSON format)
- [ ] Environment promotion: dev → staging → production

---

## Testing (Ongoing)

- [ ] Unit tests: intent classifier
- [ ] Unit tests: lead scoring
- [ ] Unit tests: prompt builder
- [ ] Integration tests: `/api/message` route
- [ ] Integration tests: RLS policy isolation
- [ ] Integration tests: WhatsApp webhook handler
- [ ] E2E: signup → create bot → send test message
- [ ] E2E: WhatsApp connection flow
- [ ] Load test: 100 concurrent conversations
