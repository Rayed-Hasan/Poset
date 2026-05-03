# Velora — System Design Document (SDD) & Technical Design Document (TDD)

| Version | 1.0 | Owner | Engineering |
|---|---|---|---|

---

## Part A — System Design Document (SDD)

---

## 1. System Overview

Velora is a multi-tenant SaaS platform with three primary subsystems:

1. **Customer-facing AI Bot** — responds to end-users via web widget or WhatsApp
2. **Admin Dashboard** — business owners manage bots, CRM, billing, settings
3. **AI Sales Agent Pipeline** — intent classification → strategy routing → lead scoring → handoff

---

## 2. High-Level Architecture

```
┌─────────────────────────────────────────────────────────┐
│                      CLIENTS                            │
│  ┌─────────────┐  ┌──────────────┐  ┌───────────────┐  │
│  │  React SPA  │  │ Embed Widget │  │  WhatsApp     │  │
│  │  (Dashboard)│  │  (Vanilla JS)│  │  (Meta API)   │  │
│  └──────┬──────┘  └──────┬───────┘  └───────┬───────┘  │
│         │                │                  │           │
└─────────┼────────────────┼──────────────────┼───────────┘
          │                │                  │
          ▼                ▼                  ▼
┌─────────────────────────────────────────────────────────┐
│               BACKEND — Node.js + Express               │
│                                                         │
│  ┌────────────┐  ┌────────────┐  ┌──────────────────┐  │
│  │ Auth       │  │ REST API   │  │ WhatsApp Handler  │  │
│  │ Middleware │  │ Routes     │  │ (Webhook Router)  │  │
│  └────────────┘  └────────────┘  └──────────────────┘  │
│                                                         │
│  ┌──────────────────────────────────────────────────┐   │
│  │              AI PIPELINE                         │   │
│  │  Intent Classify → Strategy Router → RAG → LLM  │   │
│  │  Lead Score → Handoff Check → Response           │   │
│  └──────────────────────────────────────────────────┘   │
│                                                         │
│  ┌────────────────┐  ┌───────────────────────────────┐  │
│  │ Job Queue      │  │ WebSocket (Socket.io)          │  │
│  │ (BullMQ/Redis) │  │ Real-time inbox updates        │  │
│  └────────────────┘  └───────────────────────────────┘  │
└──────────────────────────────────────────┬──────────────┘
                                           │
          ┌────────────────────────────────┼──────────────┐
          │           DATA LAYER           │              │
          ▼                               ▼              ▼
┌──────────────────┐  ┌──────────────┐  ┌────────────────┐
│ Supabase         │  │ Redis        │  │ External APIs  │
│ PostgreSQL+pgvec │  │ (Upstash)    │  │ OpenRouter LLM │
│ Auth + Storage   │  │ Cache+Queue  │  │ Meta WhatsApp  │
│ RLS policies     │  │              │  │ Razorpay         │
└──────────────────┘  └──────────────┘  └────────────────┘
```

---

## 3. Request Lifecycle

### 3.1 Web Widget Chat Request

```
1. User types message in widget
2. Widget POSTs to /api/message {message, bot_id, visitor_id, conversation_history}
3. Auth middleware: validates bot API key (public, scoped to bot)
4. Input validation: UUID check, length limits, type checks
5. getKnowledgeBase(bot_id) — Supabase pgvector similarity search (k=5)
6. buildMessages(message, context, history) — assembles messages array
7. callOpenRouter(messages) — POST to OpenRouter API
8. Store message + AI reply to messages table
9. Check lead capture trigger
10. Return { reply } to widget
11. Widget renders AI response
```

### 3.2 WhatsApp Message Request

```
1. Customer sends WhatsApp message
2. Meta webhook fires POST /api/webhooks/whatsapp
3. Verify webhook signature (X-Hub-Signature-256)
4. Extract: from, message_text, phone_number_id, message_id
5. Lookup integration by phone_number_id → get workspace_id, bot_id
6. Find or create conversation record
7. classifyIntent(message_text) → {intent, confidence, signals}
8. selectSalesStrategy(intent, conversation.sales_stage) → strategy_prompt
9. getKnowledgeBase(bot_id) → top-5 chunks
10. buildMessages(message, context, history, strategy_prompt)
11. callOpenRouter(messages) → reply
12. updateSalesStage(conversation_id, newStage)
13. updateLeadScore(lead_id, signals) → new score
14. if score ≥ 80: triggerHandoffAlert(workspace_id, lead_id)
15. sendWhatsAppReply(phone_number, reply) via Meta API
16. Store message + reply to DB
```

---

## 4. AI Sales Agent — Technical Design

### 4.1 Intent Classification

**Method:** Single LLM call with structured JSON output constraint.

**Prompt:**
```
Classify the following customer message into one of these intents:
- greeting: simple hello, how are you, etc.
- product_inquiry: asking about features, availability, specifications
- price_check: asking about cost, pricing plans, discounts
- objection: expressing concern, hesitation, comparison with competitors
- ready_to_buy: expressing purchase intent, asking how to buy, requesting demo
- support: asking for help with existing product or issue
- off_topic: unrelated to the business

Return ONLY valid JSON: {"intent": "<intent>", "confidence": <0-1>, "signals": ["<signal1>"]}

Message: "{userMessage}"
```

### 4.2 Sales Stage Machine

```
States: awareness → interest → consideration → intent → purchase

Transitions:
  greeting         → awareness
  product_inquiry  → interest    (if current < interest)
  price_check      → consideration (if current < consideration)
  objection        → consideration (hold stage, change strategy)
  ready_to_buy     → intent
  lead captured    → purchase
```

### 4.3 Strategy Prompt Map

| Intent | Stage | Strategy Prompt Suffix |
|---|---|---|
| greeting | any | "Welcome warmly. Ask one open question to understand their need." |
| product_inquiry | awareness | "Explain the product clearly. Focus on the top 2–3 benefits. End with a question." |
| price_check | interest | "Share pricing confidently. Anchor with value first, then price. Offer trial." |
| price_check | consideration | "Acknowledge price sensitivity. Offer comparison. Highlight ROI." |
| objection | any | "Acknowledge concern without dismissing. Reframe with evidence. Stay warm." |
| ready_to_buy | intent | "Express enthusiasm. Ask for their email/number to send next steps. Urgency optional." |
| support | any | "Switch to support mode. Retrieve from knowledge base. Offer handoff if unsure." |

### 4.4 Lead Scoring Rubric

| Signal | Points |
|---|---|
| Sent ≥ 3 messages | +10 |
| Asked about pricing | +15 |
| Provided name | +10 |
| Provided email | +20 |
| Provided phone | +20 |
| Said "ready to buy" / "how to order" | +25 |
| Expressed objection (but still engaged) | +5 |
| Asked for demo | +20 |
| **Max score** | **100** |

---

## 5. Multi-Tenant Data Isolation

### 5.1 Enforcement Layers

```
Layer 1 — JWT:    workspace_id in token payload
Layer 2 — API:    WHERE workspace_id = req.workspaceId
Layer 3 — RLS:    Supabase policy on every table
```

### 5.2 RLS Template (Applied to All Tenant Tables)

```sql
ALTER TABLE {table_name} ENABLE ROW LEVEL SECURITY;

CREATE POLICY {table_name}_isolation ON {table_name}
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()
    )
  );
```

Tables with RLS: `workspaces`, `bots`, `knowledge_base_documents`, `embeddings`, `conversations`, `messages`, `leads`, `workflows`, `integrations`

### 5.3 WhatsApp Webhook Routing (No Auth Token Available)

```javascript
// Webhook arrives without user session — route by phone_number_id
const { phone_number_id } = webhookPayload.entry[0].changes[0].value.metadata;

const integration = await supabase
  .from('integrations')
  .select('workspace_id, bot_id')
  .eq('meta_phone_number_id', phone_number_id)
  .eq('status', 'connected')
  .single();

// From this point, all queries scoped to integration.workspace_id
```

---

## Part B — Technical Design Document (TDD)

---

## 6. File & Folder Structure

```
velora/
├── server/                    # Backend — Node.js + Express
│   ├── index.js               # Entry point, server setup
│   ├── supabaseClient.js      # Supabase singleton
│   ├── middleware/
│   │   ├── auth.js            # JWT validation, workspace context
│   │   ├── validate.js        # Zod validation wrappers
│   │   ├── rateLimit.js       # express-rate-limit config
│   │   └── errorHandler.js    # Global error middleware
│   ├── routes/
│   │   ├── message.js         # POST /api/message
│   │   ├── knowledge.js       # CRUD /api/knowledge
│   │   ├── conversations.js   # GET/POST /api/conversations
│   │   ├── leads.js           # CRUD /api/leads
│   │   ├── bots.js            # CRUD /api/bots
│   │   ├── billing.js         # Razorpay routes
│   │   ├── webhooks.js        # POST /api/webhooks/whatsapp
│   │   └── integrations.js    # WhatsApp connect/disconnect
│   ├── services/
│   │   ├── ai/
│   │   │   ├── openrouter.js  # callOpenRouter()
│   │   │   ├── intent.js      # classifyIntent()
│   │   │   ├── rag.js         # getKnowledgeBase(), buildMessages()
│   │   │   ├── strategy.js    # selectSalesStrategy()
│   │   │   └── scoring.js     # updateLeadScore(), checkHandoff()
│   │   ├── whatsapp/
│   │   │   ├── router.js      # Route webhook to workspace
│   │   │   ├── sender.js      # sendWhatsAppReply()
│   │   │   └── optout.js      # handleOptOut()
│   │   ├── embedding/
│   │   │   ├── chunker.js     # Recursive text splitter
│   │   │   ├── embedder.js    # OpenAI embedding API call
│   │   │   └── ingester.js    # URL scraper + document parser
│   │   └── billing/
│   │       ├── razorpay.js    # Razorpay client + helpers
│   │       └── usage.js       # Conversation counter, limit check
│   └── jobs/
│       ├── queue.js           # BullMQ setup
│       └── workers/
│           ├── documentWorker.js   # Process uploads async
│           └── workflowWorker.js   # Execute automation workflows
│
├── client/                    # Frontend — React + Vite
│   ├── src/
│   │   ├── main.jsx
│   │   ├── App.jsx
│   │   ├── router.jsx         # React Router setup
│   │   ├── lib/
│   │   │   ├── supabase.js    # Supabase client (browser)
│   │   │   ├── api.js         # Axios instance + interceptors
│   │   │   └── utils.js
│   │   ├── store/             # Zustand stores
│   │   │   ├── authStore.js
│   │   │   └── workspaceStore.js
│   │   ├── pages/
│   │   │   ├── auth/          # Signup, Login, Verify, Reset
│   │   │   ├── onboarding/    # Workspace, Plan, Payment
│   │   │   └── dashboard/     # All dashboard pages
│   │   ├── components/
│   │   │   ├── layout/        # Sidebar, Header, Shell
│   │   │   ├── overview/      # KPI cards, activity feed
│   │   │   ├── inbox/         # Conversation list + thread
│   │   │   ├── training/      # KB upload, URL, FAQ
│   │   │   ├── crm/           # Leads table, detail, pipeline
│   │   │   ├── channels/      # Widget config, WhatsApp connect
│   │   │   ├── billing/       # Plan display, invoices
│   │   │   ├── settings/      # Team, API keys, workspace
│   │   │   └── ui/            # Shared: Button, Input, Modal...
│   │   └── hooks/             # Custom React hooks
│
├── widget/                    # Embeddable widget (vanilla JS)
│   ├── src/
│   │   ├── widget.js          # Main widget logic
│   │   ├── ui.js              # DOM manipulation
│   │   └── api.js             # fetch to /api/message
│   └── dist/                  # Built widget.min.js
│
├── supabase/
│   ├── migrations/            # SQL migration files
│   └── seed.sql               # Test data
│
├── .env.example
├── docker-compose.yml         # Local dev: Supabase + Redis
└── .github/workflows/
    ├── ci.yml                 # Lint + test on PR
    └── deploy.yml             # Deploy on main merge
```

---

## 7. Key Implementation Patterns

### 7.1 Middleware Chain (Every Protected Route)

```javascript
router.post('/leads', 
  verifyJWT,          // 1. Extract and validate JWT
  requireWorkspace,   // 2. Attach workspace_id to req
  requireRole('member'), // 3. Check role permission
  validateBody(LeadSchema), // 4. Zod schema validation
  leadsController.create   // 5. Business logic
);
```

### 7.2 Error Response Standard

```javascript
// All errors follow this shape:
{
  "error": "Human-readable safe message",
  "code": "ERROR_CODE",        // optional, for client handling
  "field": "email"             // optional, for form validation errors
}
```

### 7.3 Supabase Query Pattern

```javascript
// Always scope by workspace_id — never trust client-provided workspace
const { data, error } = await supabase
  .from('leads')
  .select('*')
  .eq('workspace_id', req.workspaceId)  // from JWT, not req.body
  .eq('status', 'new')
  .order('created_at', { ascending: false })
  .limit(50);

if (error) {
  logger.error('[leads/list]', error.message);
  throw new AppError('Failed to retrieve leads', 500);
}
```

### 7.4 Async Job Pattern (Document Processing)

```javascript
// Route: immediately return, process in background
app.post('/api/knowledge/upload', async (req, res) => {
  const doc = await createDocumentRecord(req.file, req.botId);
  await documentQueue.add('process-document', { documentId: doc.id });
  res.status(202).json({ id: doc.id, status: 'processing' });
});

// Worker: runs in separate process
documentQueue.process('process-document', async (job) => {
  const { documentId } = job.data;
  await parseDocument(documentId);
  await chunkDocument(documentId);
  await embedChunks(documentId);
  await updateDocumentStatus(documentId, 'ready');
});
```
