# Velora — Business Requirements Document (BRD)

| Field | Detail |
|---|---|
| Version | 1.0 |
| Status | For Review |
| Owner | Product / Business Team |

---

## 1. Business Purpose

Velora exists to solve a specific, high-value problem: **small and medium businesses lose revenue because they cannot respond to customers fast enough, at scale, across the channels their customers actually use — primarily WhatsApp, Instagram, and web chat.**

The product generates revenue by charging businesses a monthly subscription to deploy an AI agent that handles customer support and actively drives sales, 24/7, without additional headcount.

---

## 2. Business Objectives

| Objective | Measurable Outcome | Timeline |
|---|---|---|
| Generate recurring revenue | Reach ₹10,00,000 MRR | Month 6 |
| Validate product-market fit | < 5% monthly churn | Month 6 |
| Prove WhatsApp sales agent value | 20%+ of converted leads assisted by sales agent | Month 4 |
| Build distribution | 100 paying businesses | Month 3 |
| Establish unit economics | LTV > 10x CAC | Month 9 |

---

## 3. Business Context

### 3.1 Market Conditions

- WhatsApp has 2B+ users; it is the primary business communication channel in India, Southeast Asia, Latin America, and Africa — all high-growth SMB markets
- The conversational AI market grows ~25% YoY; SMB adoption lags enterprise by 3–5 years, creating a first-mover window
- Existing solutions (Intercom, Zendesk, ManyChat) either lack AI depth or are priced for mid-market ($200–$2000/month)
- No affordable, WhatsApp-native, AI-first sales agent product exists in the under-$100/month segment

### 3.2 Business Model

**Primary:** Monthly recurring subscription (SaaS)  
**Secondary:** Conversation overages (₹5/100 msgs Growth, ₹4/100 msgs Scale)  
**Future:** Agency / white-label licensing, marketplace add-ons

### 3.3 Revenue Model

```
Starter  (₹1,299/mo)  × volume  → baseline MRR, high acquisition
Growth   (₹2,999/mo)  × volume  → primary revenue driver (push this)
Scale    (₹7,999/mo)  × volume  → high-value, low-churn segment
Agency   (custom)               → future enterprise/channel revenue
```

**WhatsApp BYOWA Model:** Velora uses a Bring Your Own WABA model. Each business connects their own Meta WhatsApp Business Account. Velora routes messages through the customer's credentials — Meta billing is the customer's responsibility. This results in zero WhatsApp conversation costs for Velora, contributing to ~87-89% gross margins across all plans.

**Overage Revenue:** ₹5/100 msgs (Growth), ₹4/100 msgs (Scale) — revenue after 51% / 39% margin respectively.

---

## 4. Stakeholders

| Stakeholder | Role | Primary Interest |
|---|---|---|
| Founder / CEO | Decision maker | Revenue, market fit, investor readiness |
| CTO / Lead Dev | Technical execution | Architecture, delivery, code quality |
| Early customers | Design partners | Fast value, reliability, WhatsApp features |
| Investors / Incubators | Capital providers | Market size, defensibility, growth rate |
| Meta (Facebook) | API provider | Policy compliance, BSP relationship |

---

## 5. Business Requirements

### 5.1 Core Business Requirements

**BR-001: The product must generate measurable, recurring revenue within 90 days of launch.**
- Acceptance: ≥ 10 paying customers at end of Month 3

**BR-002: The product must demonstrate clear ROI for customers.**
- Acceptance: Customers report saving ≥ 5 hours/week on support or capturing ≥ 10 leads/month through the bot

**BR-003: The product must be operable by non-technical business owners.**
- Acceptance: A non-developer can deploy a working chatbot in < 30 minutes without documentation

**BR-004: The product must support WhatsApp as a first-class channel.**
- Acceptance: Full send/receive + AI response loop via official Meta WhatsApp Cloud API

**BR-005: The product must include an AI sales agent, not just a support bot.**
- Acceptance: Agent detects buying intent, qualifies leads, and scores them — distinguishing Velora from FAQ-only competitors

**BR-006: The product must be priced accessibly for SMBs.**
- Acceptance: Entry tier at ₹1,299/month; WhatsApp + sales features at ₹2,999/month

**BR-007: The product must be compliant with Meta's WhatsApp Business Policy.**
- Acceptance: No policy violations in first 6 months; opt-out mechanism fully functional

**BR-008: The product must protect customer data with enterprise-grade isolation.**
- Acceptance: No cross-tenant data leakage in security audit; RLS policies verified on all tables

**BR-009: The product must support GST-compliant billing with Razorpay for the Indian market.**
- Acceptance: Razorpay integration with proper GST invoicing and INR pricing

### 5.2 Business Rules

| Rule ID | Rule | Enforcement |
|---|---|---|
| BRU-001 | Each workspace's data is completely isolated from all others | Database RLS + API scoping |
| BRU-002 | Conversations exceeding plan limit stop bot responses; admin notified | Usage metering + enforcement middleware |
| BRU-003 | WhatsApp messages outside 24h window require Meta-approved templates | 24h window check in message router |
| BRU-004 | STOP/UNSUBSCRIBE keywords must halt all outbound messaging to that contact | Opt-out handler, stored in contacts table |
| BRU-005 | Lead scores ≥ 80 must trigger a real-time human notification | Async handoff check after every AI response |
| BRU-006 | Billing access restricted to Admin role only | Role-based middleware |
| BRU-007 | API keys may only be generated on Scale plan | Plan check in key generation route |

---

## 6. Constraints

| Type | Constraint |
|---|---|
| Budget | Development must be executable by a small team (1–3 developers) within bootstrap budget |
| Regulatory | Must comply with GDPR (EU), PDPA (Southeast Asia), and Meta WhatsApp Business Policy |
| Technology | Must use official Meta WhatsApp Cloud API — no unofficial WhatsApp libraries |
| Timeline | MVP must be deployable within 3 months |
| Dependencies | OpenRouter API uptime and pricing directly affect product reliability and margins |

---

## 7. Assumptions

- Businesses in target markets have access to WhatsApp Business API (or can obtain it through a BSP)
- Early customers are willing to onboard and provide feedback in exchange for discounted pricing
- OpenRouter pricing remains stable enough to maintain margins at ₹1,299/month entry tier
- Meta's WhatsApp Business API policies do not materially change during the first year

---

## 8. Dependencies

| Dependency | Type | Risk Level |
|---|---|---|
| Meta WhatsApp Cloud API | External API | High — policy changes can disable core feature |
| OpenRouter / LLM providers | External API | Medium — cost and availability risk |
| Supabase | Infrastructure | Low — managed service with pgvector for RAG embeddings |
| Razorpay | Payment processing | Low — 2% transaction fee, UPI/card/netbanking |

---

## 9. Success Criteria (Business Level)

| Criterion | Target | Measurement |
|---|---|---|
| Revenue | ₹10,00,000 MRR by Month 6 | Razorpay MRR dashboard |
| Retention | < 5% monthly churn | Razorpay churn tracking |
| Activation | 60% of signups deploy a working bot | Product analytics |
| NPS | > 40 | Monthly customer survey |
| Sales agent value | 20%+ of converted leads assisted by agent | CRM lead_source tracking |
