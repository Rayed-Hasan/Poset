# VELORA — Product Requirements Document
**AI Customer Support & WhatsApp Sales Automation Platform**

| Field | Details |
|---|---|
| Document Version | 2.0 |
| Status | For Investor / Incubator Review |
| Product Name | Velora (Working Name) |
| Product Type | B2B SaaS Platform |
| Document Owner | Product Team |
| Last Updated | 2025 |

---

## Revision History

| Version | Date | Author | Summary |
|---|---|---|---|
| 0.1 | 2025-Q1 | Product Team | Initial draft — internal alignment |
| 0.9 | 2025-Q2 | Product Team | Added technical specs, data model, security |
| 1.0 | 2025-Q2 | Product Team | First full release for stakeholder review |
| 2.0 | 2025-Q2 | Product Team | Added platform layer, onboarding flow, multi-tenant arch, WhatsApp sales agent |

---

## 1. Executive Summary

Velora is a B2B SaaS platform that enables businesses to deploy AI-powered customer support and sales automation across WhatsApp, Instagram, and web chat — from a single dashboard.

Built for small and growing businesses in India and emerging markets, Velora connects to a business's existing WhatsApp Business API account and website, trains an AI agent on their product knowledge base, and begins resolving customer queries, qualifying leads, and moving prospects through a sales funnel — without human intervention.

The platform includes a confidence-tiered RAG engine that answers from verified knowledge (not hallucination), a sales strategy state machine that adapts conversation style based on buyer intent and funnel stage, a full CRM with lead scoring and pipeline tracking, a no-code automation workflow builder, and a monthly AI-generated performance report.

Velora is priced for India: ₹1,299/month (Starter), ₹2,999/month (Growth), ₹7,999/month (Scale) — 6–10× cheaper than Intercom or Zendesk, with WhatsApp-native capabilities neither offers.

### 1.1 Strategic Rationale

The global conversational AI market is projected to exceed $32B by 2030, with WhatsApp alone hosting over 2 billion active users. The majority of SMBs in emerging and developing markets conduct customer interactions primarily on WhatsApp. Existing enterprise tools (Intercom, Zendesk, Drift) are priced out of reach for small businesses and lack WhatsApp-native workflows. Velora targets this underserved segment with a product built WhatsApp-first, AI-first, and priced for early-stage companies.

### 1.2 Key Outcomes

- Enable any business to deploy an AI support agent in under 30 minutes
- Automate 70%+ of tier-1 customer queries without human intervention
- Capture and qualify inbound leads automatically within every conversation
- Provide a revenue-generating automation layer for WhatsApp sales flows
- Close sales autonomously via WhatsApp at any hour through the AI Sales Agent

---

## 2. Problem Statement

### 2.1 Market Pain Points

| Problem | Impact | Affected Segment |
|---|---|---|
| 24/7 support impossible without large teams | Lost revenue, customer churn | All SMBs |
| WhatsApp conversations handled manually | Slow response, inconsistency | Retail, D2C, E-comm |
| Leads lost mid-conversation | Revenue leakage | Sales-focused businesses |
| Enterprise tools too expensive ($200–$2000/mo) | No AI adoption | Startups, agencies |
| No unified CRM + chat + automation platform | Fragmented tooling, data silos | Growing businesses |
| AI bots that only answer FAQs — no sales capability | Missed revenue opportunities | All segments |

### 2.2 Market Opportunity

- Global SMB addressable market: 400M+ businesses worldwide
- WhatsApp Business API adoption growing 35% YoY
- $32B conversational AI market by 2030 (Grand View Research)
- Competitor pricing gap: nothing quality exists below ₹2,999/month
- No affordable WhatsApp-native AI **sales** agent exists in market

---

## 3. Goals & Objectives

### 3.1 Business Goals

| Goal | Target Metric | Timeline |
|---|---|---|
| Acquire paying customers | 100 businesses at end of Month 3 | MVP Launch |
| Prove product-market fit | ₹10,00,000 MRR | Month 6 |
| Validate WhatsApp channel | 50% of active users use WhatsApp integration | Month 4 |
| Reduce churn | < 5% monthly churn | Ongoing |
| Reach growth inflection | ₹50,00,000 MRR | Month 12 |

### 3.2 Product Goals

| Goal | Success Criterion |
|---|---|
| Fast time-to-value | Business deploys first bot in < 30 minutes from signup |
| High automation rate | Bot resolves 70%+ queries without escalation |
| Reliable performance | < 3s average response time, 99.9% uptime |
| Lead capture effectiveness | Bot captures lead data in 40%+ of sales conversations |
| Sales agent conversion | WhatsApp sales agent contributes to 20%+ of business revenue events |

### 3.3 Non-Goals (v1 Scope)

- Voice AI agents or telephony integration
- Native mobile apps (iOS / Android)
- AI appointment booking
- Third-party integrations beyond WhatsApp (Shopify, HubSpot, Zapier)
- Marketing campaign automation

---

## 4. Stakeholders & RACI

### 4.1 RACI Matrix

| Activity | Product | Engineering | Design | QA | Marketing |
|---|---|---|---|---|---|
| Requirements definition | R/A | C | C | I | I |
| System architecture | I | R/A | I | I | I |
| UI/UX design | C | I | R/A | I | I |
| Backend development | I | R/A | I | C | I |
| Frontend development | I | R/A | C | C | I |
| QA & testing | C | C | I | R/A | I |
| Launch readiness | A | R | R | R | R |

> R = Responsible · A = Accountable · C = Consulted · I = Informed

---

## 5. User Personas

### Persona 1 — SMB Owner (Primary)

| Attribute | Detail |
|---|---|
| Name | Sarah — Online Boutique Owner |
| Business Type | D2C fashion brand on Instagram & WhatsApp |
| Tech Comfort | Medium |
| Daily Messages | 40–80 WhatsApp inquiries/day |
| Pain Points | Misses leads at night. Repetitive queries. No CRM. |
| Goals | Automate replies. Capture leads. Grow sales. |
| Willingness to Pay | ₹1,299–₹2,999/month |

### Persona 2 — Startup Founder (Secondary)

| Attribute | Detail |
|---|---|
| Name | Alex — SaaS Startup Founder |
| Business Type | B2B SaaS, 0–2 support staff |
| Tech Comfort | High |
| Pain Points | Support load killing product focus. No budget for team. |
| Goals | Automate tier-1 support. API access. |
| Willingness to Pay | ₹2,999–₹7,999/month |

### Persona 3 — Agency Manager (Tertiary)

| Attribute | Detail |
|---|---|
| Name | Marcus — Digital Marketing Agency |
| Business Type | Agency managing 5–20 client WhatsApp accounts |
| Pain Points | Needs multi-workspace management. White-labeling. |
| Willingness to Pay | Custom / agency pricing |

---

## 6. User Stories & Acceptance Criteria

### US-001: Account Creation
**As a** business owner, **I want to** create an account and workspace **so that** I can start setting up my AI bot.

**Acceptance Criteria:**
- User can sign up with email + password or Google OAuth
- Email verification sent within 30 seconds
- On first login, onboarding wizard launches automatically
- Workspace created with unique subdomain slug

### US-002: Knowledge Base Upload
**As a** business owner, **I want to** upload documents **so that** the AI can answer questions about my business.

**Acceptance Criteria:**
- Supported: PDF, DOCX, TXT, CSV, URL scrape
- Max file size: 25MB
- Processing status shown: uploading → indexing → ready
- Embeddings generated within 60 seconds for files < 5MB

### US-003: Website Widget Installation
**Acceptance Criteria:**
- Single-line JS embed snippet provided
- Widget loads within 2 seconds
- Responsive on mobile and desktop

### US-004: AI Response Generation
**Acceptance Criteria:**
- Response time < 3s (p95)
- Answer sourced from knowledge base when context exists
- Polite fallback when no relevant context — no hallucination

### US-005: Human Handoff
**Acceptance Criteria:**
- Bot offers handoff after 2 consecutive unresolved queries
- Triggered by: "speak to human", "agent", "support team"
- Email notification sent to business owner on handoff

### US-006: Automatic Lead Capture
**Acceptance Criteria:**
- Bot prompts for name/email/phone when sales intent detected
- Lead saved to CRM within 2 seconds
- Duplicate detection by email/phone
- Real-time notification (in-app + email) for new lead

### US-007: WhatsApp Business API Connection
**Acceptance Criteria:**
- OAuth-style Meta connection flow
- Connection verified within 5 minutes
- Bot responds to inbound WhatsApp within 3 seconds
- Meta rate limits respected

### US-008: WhatsApp AI Sales Agent
**As a** business owner, **I want** the AI to actively guide WhatsApp customers through the sales funnel **so that** I close more sales without manual effort.

**Acceptance Criteria:**
- Agent classifies message intent (greeting/inquiry/price_check/objection/ready_to_buy/support)
- Agent selects conversation strategy based on intent
- Sales stage persisted across conversation turns
- High-intent leads flagged in CRM with lead score
- Human sales rep notified in real time when buyer signals "ready to buy"

### US-009: No-Code Workflow Builder
**Acceptance Criteria:**
- Drag-and-drop canvas with Trigger → Condition → Action
- Workflow activates within 500ms of trigger event

---

## 7. Core Feature Specifications

### 7.1 AI Bot Engine

| Component | Specification |
|---|---|
| LLM Provider | OpenRouter (GPT-4o-mini default, configurable) |
| Context Strategy | RAG — top-k vector similarity search (k=5) |
| Embedding Model | text-embedding-3-small (1536 dimensions) |
| Vector Store | Supabase pgvector with HNSW indexing |
| Hallucination Guard | Strict: bot only answers from retrieved chunks |
| Response Format | Markdown supported |
| Multi-turn Memory | Last 10 messages retained per session |
| Confidence-Tiered RAG | HIGH (≥0.80), MEDIUM (≥0.65), NONE (<0.65) with different temperature and prompt framing per tier |
| Prompt Injection Protection | 8-pattern regex sanitiser active before every AI call |

### 7.2 WhatsApp AI Sales Agent

| Component | Specification |
|---|---|
| Intent Classes | greeting, product_inquiry, price_check, objection_handling, ready_to_buy, support, off_topic |
| Strategy Router | System prompt dynamically shaped per intent + sales_stage |
| Sales Stages | awareness → interest → consideration → intent → purchase |
| Lead Scoring | Auto-score 1–100 based on intent signals, engagement depth, contact provided |
| Handoff Trigger | Score ≥ 80 OR intent = ready_to_buy → real-time alert to human agent |
| State Persistence | sales_stage column on conversations table, updated per turn |
| 24h Window Compliance | Template messages used for re-engagement after 24h |

### 7.3 Knowledge Base System

| Feature | Specification |
|---|---|
| Ingestion Sources | PDF, DOCX, TXT, CSV, URL, manual FAQ |
| Chunking | 512 token chunks, 64 token overlap |
| Max Docs | 25 (Starter) / Unlimited (Growth) / Unlimited (Scale) |

### 7.4 CRM & Lead Management

| Feature | Specification |
|---|---|
| Lead Fields | Name, Email, Phone, Channel, Source, Summary, Tags, Status, Score, Notes |
| Statuses | New → Contacted → Qualified → Proposal → Converted / Lost |
| Lead Score | 1–100, auto-calculated by sales agent |
| Export | CSV export of full or filtered lead set |

### 7.5 Workflow Automation

| Component | Options |
|---|---|
| Triggers | message_received, intent_detected, lead_captured, session_started, score_threshold_reached |
| Actions | Send message, update lead, add tag, send email, webhook POST (Pro) |

---

## 8. Customer Onboarding Flow

```
Signup
  ↓
Email Verification
  ↓
Create Workspace
  ↓
Choose Plan
  ↓
Payment (Razorpay)
  ↓
Dashboard Access + Onboarding Checklist
```

### 8.1 Onboarding Checklist

| # | Step | Completion Trigger |
|---|---|---|
| 1 | Create your first AI bot | Bot record saved |
| 2 | Upload your knowledge base | ≥ 1 document in 'ready' status |
| 3 | Customize your chat widget | Color or greeting changed |
| 4 | Install widget on your website | Embed snippet copied |
| 5 | Connect WhatsApp (Growth+) | Integration status = connected |

**Activation Definition:** User has completed steps 1–4 AND received ≥ 1 inbound conversation.  
**Target:** 60% of signups reach activation within 7 days.

---

## 9. Dashboard Architecture

| Section | Sub-sections | Role Access |
|---|---|---|
| Overview | KPI cards, activity feed, checklist | All roles |
| Inbox | Live conversations, human takeover, search | Admin, Member |
| AI Training | Doc upload, URL ingestion, FAQ editor | Admin, Member |
| Automation | Workflow builder, logs | Admin |
| CRM | Leads table, detail view, history | Admin, Member |
| Channels | WhatsApp, widget settings | Admin |
| Billing | Plan, usage, invoices, upgrade | Admin only |
| Settings | Team, API keys, workspace, danger zone | Admin only |

### 9.1 Overview KPI Cards

| Card | Metric | Period |
|---|---|---|
| AI Conversations | COUNT conversations bot handled | Today / 7d / 30d |
| Leads Captured | COUNT CRM leads created | Today / 7d / 30d |
| Bot Resolution Rate | % resolved without handoff | Last 30d |
| Avg Response Time | Mean reply latency (seconds) | Last 30d |
| Sales Agent Conversions | Leads scored ≥ 80 by sales agent | Today / 7d / 30d |

---

## 10. Platform Layer

### 10.1 Billing (Razorpay)

| Feature | Specification |
|---|---|
| Processor | Razorpay — Orders API |
| Billing cycle | Monthly (Annual — 2 months free, i.e. 16.7% discount) |
| Plan upgrade | New Razorpay order created, plan unlocked on payment |
| Failed payment | Grace period logic + plan downgrade |
| Overage | ₹5 per 100 messages (Growth), ₹4 per 100 messages (Scale) |

### 10.2 Team Roles

| Role | Permissions |
|---|---|
| Admin | Full access including billing, settings, API keys |
| Member | Overview, Inbox, AI Training, CRM — no billing/settings |
| Viewer (v1.5) | Read-only Overview and CRM |

### 10.3 Usage Limits

| Limit | Starter | Growth | Scale | Enforcement |
|---|---|---|---|---|
| AI messages/month | 1,000 | 5,000 | 20,000 | Hard (Starter), Overage (Growth/Scale) |
| WhatsApp/Instagram channels | 1 | 3 | Unlimited | Hard |
| KB Documents | 25 | Unlimited | Unlimited | Hard |
| AI personas | 1 | 3 | Unlimited | Hard |
| Team seats | 2 | 5 | 15 | Hard |
| Lead scoring | No | Yes | Yes | Hard |
| CRM sync | No | Yes | Yes | Hard |
| API access | No | No | Yes | Hard |
| White-label dashboard | No | No | Yes | Hard |
| Monthly AI report | No | GPT-4o-mini | Claude Sonnet 3.5 | Hard |
| Overage messaging | No (hard cap) | Yes | Yes | Hard |

---

## 11. Multi-Tenant Architecture

### 11.1 Isolation Model

```
Platform
  │
  ├── Business A (workspace_id: uuid-aaa)
  │      ├── Bots
  │      ├── Conversations & Messages
  │      ├── Leads & CRM
  │      ├── Knowledge Base & Embeddings
  │      └── Workflows
  │
  ├── Business B (workspace_id: uuid-bbb)
  │      ├── Bots
  │      ├── Conversations & Messages
  │      ├── Leads & CRM
  │      ├── Knowledge Base & Embeddings
  │      └── Workflows
```

### 11.2 Isolation Enforcement

| Layer | Mechanism |
|---|---|
| Layer 1 — Auth | Supabase JWT; workspace_id encoded in token |
| Layer 2 — API | All queries scoped `WHERE workspace_id = :tokenWorkspaceId` |
| Layer 3 — Database | Supabase RLS policies on every tenant table |

### 11.3 RLS Policy Pattern

```sql
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY leads_workspace_isolation ON leads
  FOR ALL
  USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()
    )
  );
```

---

## 12. Channels

### 12.1 Website Widget

| Feature | Specification |
|---|---|
| Embed | Single `<script>` tag, async, non-blocking |
| Widget JS size | < 50KB gzipped, Cloudflare CDN |
| Pre-chat form | Optional name + email collection |
| Business hours | Configurable, timezone-aware |

### 12.2 WhatsApp Business API

| Feature | Specification |
|---|---|
| API | Meta WhatsApp Cloud API |
| Connection | Bring Your Own WABA — customer connects their own Meta WABA account |
| 24h window | Template messages for re-engagement after window |
| Opt-out | STOP/UNSUBSCRIBE respected; bot confirms and ceases |
| Cost model | Meta bills customer directly — Velora pays ₹0 in WhatsApp costs |

### 12.3 Instagram DMs

| Feature | Specification |
|---|---|
| API | Meta Instagram Graph API |
| Connection | OAuth via Meta Business Manager |
| Support | Full Instagram DM support with AI responses |
| Status | Currently in soft rollout — not fully in plan enforcement yet |

---

## 13. Technical Requirements

### 13.1 Non-Functional Requirements

| Category | Requirement | Target |
|---|---|---|
| Performance | Bot response time | < 3s (p95) |
| Availability | System uptime | 99.9% monthly |
| Scalability | Concurrent conversations | 10,000+ |
| Security | Data encryption at rest | AES-256 |
| Security | Data in transit | TLS 1.3 |
| Compliance | GDPR deletion | < 30 days on request |

---

## 14. Pricing & Monetization

| Feature | Starter ₹1,299/mo | Growth ₹2,999/mo | Scale ₹7,999/mo |
|---|---|---|---|
| AI messages/month | 1,000 | 5,000 | 20,000 |
| WhatsApp/Instagram channels | 1 | 3 | Unlimited |
| KB documents | 25 | Unlimited | Unlimited |
| AI personas | 1 | 3 | Unlimited |
| Team seats | 2 | 5 | 15 |
| Lead scoring | No | Yes | Yes |
| CRM sync | No | Yes | Yes |
| API access | No | No | Yes |
| White-label dashboard | No | No | Yes |
| Monthly AI report | No | GPT-4o-mini | Claude Sonnet 3.5 |
| Annual pricing | ₹12,990/year | ₹29,990/year | ₹79,990/year |
| Trial | 7-day free trial | 7-day free trial | 7-day free trial |

---

## 15. Product Roadmap

| Phase | Timeline | Key Deliverables |
|---|---|---|
| MVP v1.0 | Month 1–3 | Website chatbot, RAG KB, lead capture, WhatsApp integration + Sales Agent, CRM dashboard |
| Growth v1.5 | Month 4–6 | Workflow builder, analytics, human handoff (Slack), Instagram DMs (shipped), monthly AI reports (shipped), audit logs (shipped), MFA (shipped) |
| Scale v2.0 | Month 7–10 | API access, webhooks, competitor migration pages (shipped), white-label dashboard |
| Platform v3.0 | Month 11–18 | Voice AI, appointment booking, agency tier |

---

## 16. Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|---|---|---|---|
| AI hallucination | Medium | High | Strict RAG, confidence threshold, fallback |
| WhatsApp API ban | Low | Critical | Follow Meta BSP guidelines, opt-out handling |
| LLM cost increase | Medium | High | Prompt optimization, response caching |
| Data breach | Low | Critical | RLS, encrypted storage, pen testing |
| Sales agent bad close | Medium | Medium | Conservative prompts, human handoff on high-value deals |

---

## 17. Success Metrics

| Metric | Target (Month 6) |
|---|---|
| MRR | ₹10,00,000 |
| Active Businesses | 150 |
| Bot Resolution Rate | > 70% |
| Lead Capture Rate | > 40% |
| Sales Agent Conversion Assist | > 20% of converted leads |
| Avg Response Time | < 3s p95 |
| WhatsApp Adoption | > 50% of paying users |

---

## 18. Security Architecture

### 18.1 Credential Management

| Component | Implementation |
|---|---|
| Credential Encryption | AES-256-GCM with random IV per entry, versioned as `enc:v1:` prefix |
| Storage | Encrypted credentials stored in `integrations` table |
| Access | Decryption only in memory during API calls |

### 18.2 Rate Limiting

| Limiter | Scope | Limits |
|---|---|---|
| apiLimiter | General API endpoints | 100/min (Starter), 500/min (Growth), 2000/min (Scale) |
| authLimiter | Authentication endpoints | 10/min per IP |
| registerLimiter | Registration | 5/min per IP |
| messageLimiter | Message endpoints | Plan-based limits |
| webhookLimiter | Webhook endpoints | 1000/min per workspace |

### 18.3 Input Validation & Security

| Component | Implementation |
|---|---|
| Input Validation | Zod schemas on every route — env vars, request body, params, query |
| Prompt Injection Protection | 8-pattern regex sanitiser active before every AI call |
| Webhook Verification | HMAC-SHA256 signature verification with rawBody capture |
| Audit Logging | Full workspace-level audit trail via `audit_logs` table |

### 18.4 Authentication & Authorization

| Component | Implementation |
|---|---|
| Auth Provider | Supabase JWT with `workspace_id` encoded in token |
| MFA | Custom TOTP implementation using `otplib` |
| Session Management | JWT tokens with 1h expiry, 30d refresh rotation |
| Role-Based Access | Admin/Member roles with middleware enforcement |

### 18.5 Data Protection

| Layer | Implementation |
|---|---|
| Data at Rest | AES-256 encryption (Supabase default) |
| Data in Transit | TLS 1.3 |
| Tenant Isolation | Supabase RLS + API-layer `workspace_id` scoping |
| PII Handling | No raw PII in server logs |

### 18.6 Reliability & Monitoring

| Component | Implementation |
|---|---|
| Job Queue | BullMQ with Redis backend |
| Dead Letter Queue | `inboundWebhookDlqQueue` with `removeOnComplete: false, removeOnFail: false` |
| Retry Logic | Exponential backoff on all jobs |
| Error Tracking | Sentry integration for frontend + backend |

---

## 19. Appendix — Glossary

| Term | Definition |
|---|---|
| LLM | Large Language Model |
| RAG | Retrieval-Augmented Generation |
| pgvector | PostgreSQL vector extension |
| RLS | Row-Level Security |
| BSP | Meta Business Solution Provider |
| Sales Agent | AI agent that actively guides users through a purchase funnel |
| Intent Classification | ML/prompt step that categorizes user message purpose |
| Lead Score | 1–100 score assigned by sales agent based on buying signals |
| Handoff | Transfer of conversation from AI to human agent |
| BYOWA | Bring Your Own WhatsApp Account |
