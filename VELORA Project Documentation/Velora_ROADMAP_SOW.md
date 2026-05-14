# Velora — Roadmap & Project Plan / Statement of Work (SOW)

---

# Part A — Product Roadmap

## Roadmap Overview

```
Month:  1────2────3    4────5────6    7────8────9────10    11────12────18
        │         │    │         │    │              │     │           │
        [─── MVP ─]    [── Growth ─]  [─── Scale ───]     [─ Platform ─]
        v1.0           v1.5           v2.0                 v3.0
```

---

## Phase 1 — MVP (Month 1–3)

**Theme:** Launch a working product that reaches ₹1.8L MRR by Month 6

### Deliverables

| Feature | Description | Priority |
|---|---|---|
| Website chat widget | Embeddable JS widget with AI responses | 🔴 Must |
| RAG knowledge base | Upload docs, URL ingestion, FAQ editor | 🔴 Must |
| WhatsApp integration | Meta Cloud API — send + receive + AI reply | 🔴 Must |
| WhatsApp AI Sales Agent | Intent classify, strategy routing, lead scoring, handoff | 🔴 Must |
| Lead capture + CRM | Auto-capture, leads table, status tracking | 🔴 Must |
| Dashboard | Overview, Inbox, AI Training, CRM, Channels | 🔴 Must |
| Onboarding flow | Signup → workspace → plan → payment → checklist | 🔴 Must |
| Billing (Razorpay) | Orders API, plan enforcement, invoices | 🔴 Must |
| Multi-tenant isolation | RLS, workspace scoping, JWT auth | 🔴 Must |
| Human takeover | One-click takeover + resume AI in Inbox | 🟠 High |

### Success Criteria
- 100 paying customers
- < 3s p95 response time
- 99.9% uptime
- Bot resolution rate > 70%
- Sales agent assists > 20% of converted leads

---

## Phase 2 — Growth (Month 4–6)

**Theme:** Deepen product to reduce churn and increase ARPU

| Feature | Description | Priority |
|---|---|---|
| Workflow automation builder | No-code drag-drop: trigger → condition → action | 🔴 Must |
| Analytics dashboard | Resolution rate, lead capture rate, response time charts | 🟠 High |
| Human handoff via Slack | Slack integration for handoff notifications + reply | 🟠 High |
| Multi-language bot responses | Auto-detect + respond in Spanish, Portuguese | 🟡 Medium |
| Annual billing | 20% discount for annual commitment | 🟡 Medium |
| Conversation tagging | Tag conversations for segmentation | 🟡 Medium |
| Bot A/B testing | Test 2 persona prompts; measure resolution rate | 🟢 Low |

### Success Criteria
- ₹25L MRR
- 60%+ of Growth/Scale users have ≥ 1 active workflow
- Monthly churn < 4%

---

## Phase 3 — Scale (Month 7–10)

**Theme:** Open to developers and grow through integrations

| Feature | Description | Priority |
|---|---|---|
| Public REST API (Scale) | Programmatic access to leads, conversations, bots | 🔴 Must |
| Webhook delivery (Scale) | POST to external URL on lead capture, new conversation | 🔴 Must |
| Shopify integration | Sync product catalog to knowledge base | 🟠 High |
| HubSpot lead push | Sync Velora leads to HubSpot CRM | 🟠 High |
| Zapier connector | 1000+ app connections via Zapier | 🟠 High |
| Advanced analytics | Funnel analysis, cohort retention, LTV dashboard | 🟡 Medium |
| SSO / SAML | Enterprise sign-on for larger customers | 🟢 Low |

### Success Criteria
- ₹50L MRR
- 10+ active integrations in use
- NPS > 45

---

## Phase 4 — Platform (Month 11–18)

**Theme:** Become the complete conversational AI platform

| Feature | Description |
|---|---|
| Voice AI agents | AI phone agent for inbound calls |
| AI appointment booking | Bot books calendar slots autonomously |
| Marketing automation | Drip campaigns via WhatsApp |
| White-label / agency tier | Agencies resell Velora under their brand |
| Marketplace | Third-party bot templates and integrations |

### Success Criteria
- $100K MRR
- Agency partnerships: 10+ signed
- International expansion: India, SE Asia, LATAM offices/presence

---

---

# Part B — Project Plan & Statement of Work (SOW)

---

## 1. Project Summary

| Field | Detail |
|---|---|
| Project Name | Velora MVP Development |
| Version | 1.0 |
| Start Date | Month 1, Day 1 |
| Target MVP Launch | End of Month 3 |
| Team Size | 1–3 developers |
| Budget | Bootstrap (self-funded / pre-seed) |

---

## 2. Scope of Work

### 2.1 In Scope — MVP

1. **Backend API** — Node.js/Express REST API with all routes listed in `API_DOCS.md`
2. **AI Pipeline** — RAG + intent classification + sales strategy engine + lead scoring
3. **WhatsApp Integration** — Meta Cloud API inbound/outbound + webhook handler
4. **React Dashboard** — All 8 navigation sections fully functional
5. **Embeddable Widget** — Vanilla JS, < 50KB, CDN-deployed
6. **Database** — All Supabase tables, RLS policies, migrations
7. **Billing** — Razorpay subscriptions, plan enforcement, invoice history
8. **Auth** — Supabase Auth, JWT, Google OAuth, workspace-scoped sessions
9. **CI/CD** — GitHub Actions pipeline, Oracle Cloud + Vercel deployment

### 2.2 Out of Scope — MVP

- Voice AI
- Mobile apps
- Third-party CRM integrations (HubSpot, Shopify)
- Multi-language UI
- Advanced analytics beyond basic KPI cards

---

## 3. Sprint Plan

### Sprint 1 (Week 1–2): Foundation
**Goal:** Server running, database live, auth working

| Task | Owner | Days |
|---|---|---|
| Repo setup, ESLint, Prettier, CI | Dev | 1 |
| Supabase project + migrations 001–003 | Dev | 2 |
| Express server skeleton + middleware | Dev | 1 |
| Auth routes (signup, login, verify) | Dev | 2 |
| Workspace + workspace_members CRUD | Dev | 2 |
| RLS policies (001 batch) | Dev | 1 |
| Docker Compose local dev setup | Dev | 1 |

---

### Sprint 2 (Week 3–4): AI Core
**Goal:** RAG pipeline working end-to-end

| Task | Owner | Days |
|---|---|---|
| Bot CRUD routes | Dev | 1 |
| Knowledge base document upload + Supabase Storage | Dev | 2 |
| Document chunking pipeline | Dev | 2 |
| OpenAI embedding generation | Dev | 1 |
| pgvector HNSW index + similarity query | Dev | 1 |
| `/api/message` route (full RAG flow) | Dev | 2 |
| Intent classification (LLM structured output) | Dev | 1 |

---

### Sprint 3 (Week 5–6): WhatsApp Sales Agent
**Goal:** Full WhatsApp → AI → reply loop working

| Task | Owner | Days |
|---|---|---|
| WhatsApp webhook handler + routing | Dev | 2 |
| Sales stage machine | Dev | 2 |
| Strategy prompt router | Dev | 1 |
| Lead scoring engine | Dev | 1 |
| Handoff alert system | Dev | 1 |
| WhatsApp outbound sender | Dev | 1 |
| Opt-out handler | Dev | 1 |
| 24h window enforcement | Dev | 1 |

---

### Sprint 4 (Week 7–8): CRM + Billing
**Goal:** Leads stored, Stripe subscriptions live

| Task | Owner | Days |
|---|---|---|
| Leads CRUD routes + dedup logic | Dev | 2 |
| Lead notes endpoint | Dev | 1 |
| CSV export | Dev | 1 |
| Razorpay customer + subscription creation | Dev | 2 |
| Razorpay webhook handler | Dev | 2 |
| Plan enforcement middleware | Dev | 1 |
| Usage counting (conversation meter) | Dev | 1 |

---

### Sprint 5 (Week 9–10): Dashboard (Core Screens)
**Goal:** Working dashboard for all core sections

| Task | Owner | Days |
|---|---|---|
| Auth pages (signup, login, verify, reset) | Dev | 2 |
| Onboarding wizard (workspace, plan, payment) | Dev | 2 |
| Dashboard shell (sidebar, header, routing) | Dev | 1 |
| Overview page — KPI cards | Dev | 1 |
| Inbox page — list + thread + takeover | Dev | 3 |
| AI Training page — upload + status | Dev | 2 |

---

### Sprint 6 (Week 11–12): Dashboard (Remaining) + Widget
**Goal:** Full dashboard feature complete + widget live

| Task | Owner | Days |
|---|---|---|
| CRM page — table + detail + pipeline | Dev | 2 |
| Channels page — WhatsApp connect + widget config | Dev | 2 |
| Billing page — plan + invoices + upgrade | Dev | 2 |
| Settings page — team + API keys | Dev | 1 |
| Embeddable widget build + CDN deploy | Dev | 2 |
| E2E testing + bug fixes | Dev | 1 |

---

## 4. Milestones

| Milestone | Target Date | Criteria |
|---|---|---|
| M1: API + DB live | End Week 2 | Auth works, DB queries run |
| M2: AI pipeline end-to-end | End Week 4 | `/api/message` returns RAG response |
| M3: WhatsApp sales agent live | End Week 6 | Full WA loop with intent + scoring |
| M4: Billing live | End Week 8 | Stripe subscriptions active |
| M5: Dashboard feature complete | End Week 11 | All screens functional |
| M6: Widget live | End Week 12 | Widget embeds + chats on external site |
| **MVP LAUNCH** | **End Month 3** | **First paying customer** |

---

## 5. Risks & Contingencies

| Risk | Contingency |
|---|---|
| Meta WhatsApp API approval delay | Launch with web widget only; WA as v1.1 |
| OpenRouter API outage | Fallback to direct OpenAI API |
| Razorpay setup complexity | Use Razorpay hosted checkout as interim |
| Team bandwidth constraint | Cut workflow builder to v1.5; keep core lean |

---

## 6. Definition of Done (MVP)

A feature is "done" when:
- [ ] Functionality works as per acceptance criteria
- [ ] Unit or integration test written and passing
- [ ] Error cases handled (returns correct HTTP status + safe message)
- [ ] No raw PII or secrets in logs
- [ ] Deployed to staging and smoke-tested
- [ ] PR reviewed and merged
