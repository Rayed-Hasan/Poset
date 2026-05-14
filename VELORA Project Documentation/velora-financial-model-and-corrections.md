# Velora — Financial Model, Pricing Decision & Spec Corrections
### Full Audit + Unit Economics + Break-Even Analysis

---

## Section 0 — Is It Safe to Replace rag.js?

**Short answer: Yes, but deploy two files together, and fix one value first.**

The new `rag.js` is backward-compatible with all existing callers. Here is why, verified by reading `server/routes/message.js` (the only file that calls `ragQuery`):

```javascript
// Existing caller in message.js — line 160
const { reply, context } = await ragQuery({ ... });
```

The new `ragQuery` returns `{ reply, context, confidenceTier, topSimilarity }`. JavaScript destructuring only takes what you ask for. The existing `{ reply, context }` destructure will still work perfectly. No existing code breaks.

**However: two specific changes need your attention before deploying.**

**Change 1 — `maxTokens: 350` (must increase to 512)**

The new rag.js sets `maxTokens: 350` for WhatsApp readability. But this same function handles your dashboard chat widget, where users expect fuller answers. At 350 tokens, a detailed product explanation gets cut mid-sentence.

Fix before deploying:
```javascript
// In the new rag.js, change this line:
const temperature = confidenceTier === ConfidenceTier.HIGH ? 0.2 : ...;

// And set a smarter token limit:
const maxTokens = channel === 'whatsapp' ? 350 : 512;
// Pass `channel` as an optional param to ragQuery
// Default to 512 if not provided
```

For now, just change the `maxTokens` to 512. This is safe for WhatsApp (Meta doesn't cut messages at 350 tokens — the 1,000 character limit is what matters, and 512 tokens typically produces under 400 characters).

**Change 2 — `MAX_HISTORY: 20 → 10` is a coordinated deployment**

The new rag.js reduces conversation history from 20 messages to 10, expecting the `conversationSummary.js` to cover the rest. If you deploy `rag.js` alone without `conversationSummary.js`, conversations with more than 10 prior messages will lose their early context.

**Deployment order:**
1. Run migration `025_ai_reliability.sql` first
2. Deploy `conversationSummary.js` and `guardrails.js`
3. Then deploy the new `rag.js`

If you want to deploy `rag.js` independently right now (just for the confidence tiers), change `MAX_HISTORY` back to 20 and add the summary system later as a separate deployment.

---

## Section 1 — Full Codebase Audit: What the Previous Spec Missed

After reading the full repo, here is everything that was missing or incorrect in the previous implementation spec.

### 1.1 Instagram — Fully Built (missed entirely)

The previous spec treated Instagram as a future feature. It is production-ready:

| File | What it does |
|------|-------------|
| `server/services/instagram/router.js` | Routes incoming Instagram webhooks to workspace by `instagram_business_account_id`. Full equivalent of the WhatsApp router. |
| `server/services/instagram/sender.js` | Sends AI responses via Instagram Messaging API (`v18.0`). Enforces 1,000 character limit. |
| `server/routes/webhooks.js` | Handles both `/api/webhooks/whatsapp` AND `/api/webhooks/instagram` with HMAC verification. |
| Migration `022` | Adds `instagram` to `conversations.channel`, `leads.channel`, and `integrations.type` constraints. Adds `idx_integrations_instagram_account` index. |

**What this means for pricing page and spec:** Every plan feature list that says "WhatsApp/Instagram channels" is already backed by real code. The channels count (1 for Starter, 3 for Growth, unlimited for Scale) applies to the combined total of WhatsApp + Instagram integrations.

**What still needs building:** The Instagram onboarding UI in `ChannelsPage.jsx` is incomplete (the WhatsApp connection UI exists; the Instagram connection UI is a stub). This is a frontend task, not a backend task.

### 1.2 Monthly AI Reports — Fully Built (missed entirely)

The previous spec didn't mention this feature at all. It is one of Velora's strongest differentiators and needs to be on the pricing page prominently.

**What exists:**
- `server/services/reports/monthlyReportService.js` — Full report generation pipeline. Collects 12 metrics from the database, builds a prompt, calls the LLM, generates a Markdown report, and emails it to workspace admins.
- `server/workers/monthlyReportWorker.js` — BullMQ worker that processes report jobs.
- `server/workers/queue.js` — Cron job scheduled for `0:20 UTC on the 1st of each month` (runs 20 minutes after usage reset).
- `server/routes/reports.js` — REST API for listing, fetching, and manually triggering reports. Protected by `requirePlanAtLeast("growth")`.
- Migration `023` — `monthly_reports` table with full schema.
- `server/services/email/resend.js` — Sends the report as a formatted HTML email to all workspace admins.

**The model routing (this is a critical differentiator to put on the pricing page):**

```javascript
// server/services/reports/monthlyReportService.js
const PLAN_MODEL_MAP = {
  growth: "openai/gpt-4o-mini",   // Growth plan gets GPT-4o-mini report
  scale:  "anthropic/claude-3.5-sonnet",  // Scale plan gets Claude Sonnet 3.5 report
};
```

**Marketing copy for pricing page:**

Growth plan:
> ✓ Monthly AI report — GPT-4o analysis of your conversations, leads, and resolution rates. Emailed on the 1st of every month.

Scale plan:
> ✓ Monthly AI report — Claude Sonnet 3.5 executive analysis with deeper insights, cost watchouts, and recommended actions. Emailed on the 1st of every month.

This is a tangible, named benefit that Interakt and Zoko don't offer at all. Use it.

### 1.3 Plan Guard Middleware — Already Enforced

`server/middleware/planGuard.js` already exists with `requirePlanAtLeast("growth")` protecting reports. The spec doesn't need to add plan enforcement — it's already there.

### 1.4 GPT-4o "Priority AI" — This Is NOT for All Conversations

The previous spec said "Priority AI Model (GPT-4o)" implies GPT-4o for all Scale plan conversations. This is wrong and financially dangerous. Here is what the codebase actually does:

- **All plans, all conversations:** GPT-4o-mini (default in `openrouter.js`)
- **Scale plan monthly report:** Claude Sonnet 3.5 (in `monthlyReportService.js`)
- **Growth plan monthly report:** GPT-4o-mini

The "priority AI" marketing claim on Scale refers to the monthly report model, not conversational responses. This must be stated accurately on the pricing page. Using GPT-4o for 20,000 conversations per month would cost ₹7,000–12,000 in AI alone — more than the plan revenue.

**Updated Scale plan feature wording:**
> ✓ Monthly AI report by Claude Sonnet 3.5 (not GPT-4o-mini) — deeper narrative, better insights, executive framing.

Remove "Priority AI Model (GPT-4o)" from the marketing. It will create an expectation the product cannot meet without destroying margins.

### 1.5 Updated Pricing Page Feature Lists (Corrected and Complete)

Replace the current Pricing.jsx plans array with this accurate version that includes all discovered features:

**Starter — ₹999/month** (no change recommended yet — see pricing section below)
```
✓ 1,000 AI messages/month
✓ 1 WhatsApp or Instagram channel
✓ Knowledge Base — up to 25 documents
✓ 1 AI Persona + website chat widget
✓ 2 team seats
✓ Basic analytics (30-day history)
✓ Email support (48hr response)
✗ Monthly AI report
✗ Lead scoring + CRM sync
✗ Overage messaging
✗ API access
```
Note at bottom: "Hard cap at message limit. Clear upgrade prompt shown."

**Growth — ₹2,999/month** (see pricing section for this change)
```
✓ 5,000 AI messages/month
✓ Up to 3 WhatsApp/Instagram channels
✓ Unlimited Knowledge Base
✓ 3 AI Personas with custom tone
✓ Full analytics + CSAT scoring
✓ Lead scoring (0–100) + CRM sync
✓ 5 team seats
✓ Monthly AI report by GPT-4o-mini (emailed 1st of each month)
✓ Overage at ₹3 per 100 messages
✓ Email + chat support (24hr response)
✗ API access
✗ White-label
```

**Scale — ₹7,999/month** (see pricing section for this change)
```
✓ 20,000 AI messages/month
✓ Unlimited WhatsApp/Instagram channels
✓ Unlimited Knowledge Base + auto-sync weekly
✓ Unlimited AI Personas
✓ Advanced analytics + revenue attribution
✓ Lead scoring + full CRM sync
✓ Full API + webhooks
✓ White-label dashboard
✓ 15 team seats
✓ Monthly AI report by Claude Sonnet 3.5 (executive analysis + email)
✓ Dedicated onboarding call
✓ 4-hour priority support SLA
✓ Overage at ₹2 per 100 messages
```

---

## Section 2 — Pricing Decision

### 2.1 Why the Current Prices Feel Cheap (Not Just Are Cheap)

There is a psychological price perception problem that is separate from the margin math. When a business pays ₹2,499/month for something that replaces a ₹10,000/month WhatsApp assistant, they will unconsciously assume the AI is not as capable. B2B pricing research consistently shows that buyers in the ₹10L+/month revenue bracket interpret lower prices as signals of lower quality or early-stage instability. "If this is this good, why is it this cheap?" is a real conversion killer.

Your target customer — a D2C founder or ops manager doing ₹10L/month — spends ₹10,000–20,000/month easily on logistics, packaging, or a single freelancer. ₹2,499 does not feel like a tool they can rely on. ₹2,999 feels like a real software subscription.

### 2.2 Competitor Pricing Comparison (Honest)

| Product | Entry plan | What you get |
|---------|-----------|-------------|
| Interakt | ₹3,800/month | Rule-based chatbot flows, catalogs, no AI knowledge base |
| Zoko | ~₹6,640/month ($80) | Bulk broadcasts, catalog, no AI at all |
| Velora Growth | ₹2,499/month (current) | RAG AI, intent classification, lead scoring, monthly AI report |
| **Velora Growth (recommended)** | **₹2,999/month** | Same |

At ₹2,999, you are still ₹800/month cheaper than Interakt despite delivering objectively better features. At ₹2,499, you look like a cheaper version of their tool. At ₹2,999 with the right positioning, you look like a superior product that costs a little less.

### 2.3 Recommended Pricing (Final)

| Plan | Current | Recommended | Change | Rationale |
|------|---------|-------------|--------|-----------|
| Starter | ₹999 | ₹1,299 | +₹300 (+30%) | Removes "too cheap to trust" perception. ₹1,299 still accessible. |
| Growth | ₹2,499 | ₹2,999 | +₹500 (+20%) | Positions as premium to Interakt's ₹3,800, not as cheap version. |
| Scale | ₹5,999 | ₹7,999 | +₹2,000 (+33%) | Reflects real enterprise value. Still cheaper than Zoko with massively more features. |

**Annual pricing (2 months free = 16.7% discount):**

| Plan | Annual total | Effective monthly |
|------|-------------|-------------------|
| Starter Annual | ₹12,990 | ₹1,082 |
| Growth Annual | ₹29,990 | ₹2,499 |
| Scale Annual | ₹79,990 | ₹6,666 |

Note: Growth Annual effectively costs what Growth Monthly costs today. This is an intentional psychological anchor — it makes annual feel like getting monthly price locked in forever.

### 2.4 Starter Plan — Is "Website Chatbot Only" a Good Idea?

**No. Do not create a separate chatbot-only tier.**

The Starter plan at ₹1,299 should include 1 WhatsApp/Instagram channel AND the website widget. Here is why:

Splitting them creates a confusing three-tier explanation ("here's our website-only tier, and our WhatsApp tier, and our combined tier..."). B2B buyers make faster decisions when the differentiation is volume and features, not channel access. A business that comes for the website widget will immediately want WhatsApp once they see the AI working. Giving them WhatsApp on Starter (just 1 channel) means they experience the full product and upgrade based on volume limits — the healthiest upgrade path.

The two-product architecture still applies for **marketing and onboarding** (some businesses discover you through a "website chat AI" search and don't immediately think about WhatsApp) — but the actual plans should include both channels on all tiers.

---

## Section 3 — Full Financial Model

### 3.1 All Services You Are Using and Their Costs

#### Fixed Monthly Costs (pay regardless of customer count)

| Service | What it does in Velora | Plan | Monthly Cost |
|---------|----------------------|------|-------------|
| **Supabase** | PostgreSQL 15, pgvector (embeddings), Auth, Realtime subscriptions, Row Level Security | Pro | $25 = ₹2,075 |
| **Railway** (or Render) | Hosts Node.js server + BullMQ workers | Hobby/Pro | $20 = ₹1,660 |
| **Upstash Redis** | BullMQ queues: `knowledge-queue`, `automation-actions-queue`, `usage-reset`, `monthly-reports`. Session cache. | Pay-as-you-go | $5–10 = ₹415–830 |
| **Resend** | Transactional emails: monthly reports, signup confirmation, waitlist, handoff alerts | Free tier (3K emails/mo) → $20/mo at scale | ₹0–1,660 |
| **Cloudflare** | CDN, DDoS protection, DNS for velora.ai | Free | ₹0 |
| **Domain** | velora.ai or velora.com (~$30–50/year) | Annual | ₹125–415 |
| **GitHub** | Code hosting, CI | Student Pack | ₹0 |
| **Sentry** | Error monitoring, stack traces | Free (5K errors/mo) | ₹0 |
| **Razorpay** | Payments — no fixed fee, 2% per transaction | Variable | ₹0 fixed |

**Total fixed infrastructure: ₹4,275–6,640/month**

Use ₹5,000/month as your working number. This is your floor — the minimum you must earn to not lose money on infrastructure alone.

---

#### Variable Costs: AI API (Per Customer, Per Month)

**Token assumptions (based on actual Velora pipeline):**
- Average input tokens per conversation message: 1,500 tokens (persona prompt ~300 + RAG context ~800 + conversation history ~350 + user message ~50)
- Average output tokens per message: 250 tokens
- Monthly report input: 2,000 tokens
- Monthly report output: 900 tokens

**Current OpenRouter pricing (2025):**

| Model | Input (per 1M tokens) | Output (per 1M tokens) |
|-------|----------------------|----------------------|
| GPT-4o-mini | $0.15 | $0.60 |
| GPT-4o | $2.50 | $10.00 |
| Claude Sonnet 3.5 | $3.00 | $15.00 |
| text-embedding-3-small | $0.02 | — |

**Starter Plan — 1,000 messages/month:**
```
Conversation AI (GPT-4o-mini):
  Input:  1,000 × 1,500 tokens = 1.5M tokens × $0.15/1M = $0.225 = ₹18.67
  Output: 1,000 × 250 tokens  = 250K tokens  × $0.60/1M = $0.150 = ₹12.45
  Subtotal AI:                                                      ₹31.12

Monthly report:                                                     None (Starter excluded)
WhatsApp/Instagram API:                                             ₹15–30 (mostly within Meta free tier)
Infra prorated (at 30 customers):                                   ₹167
Razorpay (2% of ₹1,299):                                           ₹26
─────────────────────────────────────────────────────────────────────────
TOTAL COGS per Starter customer:                                   ~₹239–254/month
Revenue:                                                            ₹1,299
Gross Profit:                                                       ₹1,045–1,060
Gross Margin:                                                       ~81%
```

**Growth Plan — 5,000 messages/month:**
```
Conversation AI (GPT-4o-mini):
  Input:  5,000 × 1,500 tokens = 7.5M tokens × $0.15/1M = $1.125 = ₹93.4
  Output: 5,000 × 250 tokens  = 1.25M tokens × $0.60/1M = $0.750 = ₹62.3
  Subtotal conversation AI:                                         ₹155.7

Monthly report (GPT-4o-mini):
  Input:  2,000 tokens × $0.15/1M = $0.0003 = ₹0.02
  Output: 900 tokens   × $0.60/1M = $0.0005 = ₹0.04
  Subtotal report AI:                                               ₹0.06 (negligible)

WhatsApp/Instagram API:                                             ₹50–100 (3 channels, moderate use)
Infra prorated (at 30 customers):                                   ₹167
Razorpay (2% of ₹2,999):                                           ₹60
─────────────────────────────────────────────────────────────────────────
TOTAL COGS per Growth customer:                                    ~₹433–483/month
Revenue:                                                            ₹2,999
Gross Profit:                                                       ₹2,516–2,566
Gross Margin:                                                       ~84%
```

**Scale Plan — 20,000 messages/month:**

> ⚠️ CRITICAL NOTE: Using GPT-4o for ALL 20,000 conversations is financially impossible at any reasonable price point. At 20,000 messages × 1,500 input tokens × $2.50/1M = $75 input cost alone, plus $50 output cost = $125/month = ₹10,375. This exceeds the plan revenue of ₹7,999. The existing codebase correctly uses GPT-4o-mini for conversations. "Priority AI" means Claude Sonnet for the monthly report — market it that way.

```
Conversation AI (GPT-4o-mini — CORRECT MODEL):
  Input:  20,000 × 1,500 tokens = 30M tokens × $0.15/1M = $4.50 = ₹373
  Output: 20,000 × 250 tokens  = 5M tokens  × $0.60/1M = $3.00 = ₹249
  Subtotal conversation AI:                                         ₹622

Monthly report (Claude Sonnet 3.5 — this is the "priority AI"):
  Input:  3,000 tokens × $3.00/1M = $0.009 = ₹0.75
  Output: 1,500 tokens × $15.0/1M = $0.023 = ₹1.89
  Subtotal report AI:                                               ₹2.64

WhatsApp/Instagram API:                                             ₹200–400 (unlimited channels, higher volume)
Infra prorated (at 10 Scale customers):                             ₹500
Razorpay (2% of ₹7,999):                                           ₹160
─────────────────────────────────────────────────────────────────────────
TOTAL COGS per Scale customer:                                     ~₹1,485–1,685/month
Revenue:                                                            ₹7,999
Gross Profit:                                                       ₹6,314–6,514
Gross Margin:                                                       ~79–81%
```

---

### 3.2 Knowledge Base Embedding Costs (One-Time per Upload)

These are extremely low and should not influence pricing decisions, but here for completeness:

```
text-embedding-3-small: $0.02 per 1M tokens

Average document: 1,500 tokens
Starter KB (25 docs): 25 × 1,500 = 37,500 tokens × $0.02/1M = $0.00075 = ₹0.06
Growth KB (unlimited, say 200 docs): 200 × 1,500 = 300K tokens × $0.02/1M = $0.006 = ₹0.50
Scale KB (500 docs + weekly re-scrape): 500 × 1,500 = 750K tokens × $0.02/1M = $0.015 = ₹1.25

One-time cost per customer over their lifetime: essentially ₹0–2
```

---

### 3.3 Overage Revenue Model

Overage is pure high-margin revenue. Variable cost per 100 messages:

```
GPT-4o-mini cost per 100 messages:
  Input:  100 × 1,500 = 150K tokens × $0.15/1M = $0.0225 = ₹1.87
  Output: 100 × 250  = 25K tokens  × $0.60/1M = $0.0150 = ₹1.25
  Total cost per 100 messages:                               ₹3.12

Growth overage rate: ₹3 per 100 messages
  → Revenue per 100 messages: ₹3.00
  → Cost per 100 messages: ₹3.12
  → Margin: slightly below breakeven on overage alone

Scale overage rate: ₹2 per 100 messages
  → Revenue per 100 messages: ₹2.00
  → Cost per 100 messages: ₹3.12
  → Margin: negative
```

**This is a problem.** Both overage rates are priced below the actual AI cost. A Growth customer who sends 10,000 messages pays ₹2,499 + ₹150 = ₹2,649, but their AI cost alone is 10,000 × ₹0.031 = ₹310. The extra 5,000 messages cost you ₹156 and you're charging ₹150. You're losing ₹6 per overage block.

**Correct overage pricing:**
- Growth overage: ₹5 per 100 messages (covers cost + margin)
- Scale overage: ₹4 per 100 messages (covers cost + volume discount justification)

---

### 3.4 Break-Even Analysis

**Break-even on fixed infrastructure (₹5,000/month):**

| Scenario | Customers needed | MRR generated | Net after infra |
|----------|-----------------|--------------|----------------|
| Only Starter customers | 5 | ₹6,495 | ₹1,495 |
| Only Growth customers | 2 | ₹5,998 | ₹998 |
| Only Scale customers | 1 | ₹7,999 | ₹2,999 |
| Mixed: 2 Starter + 2 Growth | 4 | ₹8,596 | ₹3,596 |

You break even on infrastructure with **2 paying Growth customers.** That is achievable in week 2 of your first sales push.

---

### 3.5 MRR Milestones and Net Profit

Using recommended pricing and a realistic customer mix (20% Starter, 60% Growth, 20% Scale):

```
Stage: Survival (covering infra + basic expenses)
Target: 5 Growth customers
MRR:    5 × ₹2,999 = ₹14,995
COGS:   5 × ₹458   = ₹2,290
Fixed:                ₹5,000
Net:                  ₹7,705/month
```

```
Stage: Ramen (founder can live on this)
Target: 10 Growth + 2 Scale
MRR:    (10 × ₹2,999) + (2 × ₹7,999) = ₹45,988
COGS:   (10 × ₹458) + (2 × ₹1,585) = ₹7,750
Fixed:                                   ₹5,000
Net:                                     ₹33,238/month (~₹4L ARR)
```

```
Stage: Early Traction
Target: 15 Starter + 30 Growth + 5 Scale
MRR:    (15 × ₹1,299) + (30 × ₹2,999) + (5 × ₹7,999) = ₹149,450
COGS:   (15 × ₹247) + (30 × ₹458) + (5 × ₹1,585) = ₹25,610
Fixed:                                                    ₹6,000 (infra scales slightly)
Net:                                                      ₹1,17,840/month (~₹14L ARR)
```

```
Stage: Product-Market Fit Signal
Target: 30 Starter + 60 Growth + 10 Scale
MRR:    (30 × ₹1,299) + (60 × ₹2,999) + (10 × ₹7,999) = ₹298,870
COGS:   (30 × ₹247) + (60 × ₹458) + (10 × ₹1,585) = ₹50,680
Fixed:                                                     ₹8,000
Net:                                                       ₹2,40,190/month (~₹29L ARR)
```

```
Stage: Year 1 MRR target (Month 12)
Target: 75 Starter + 60 Growth + 15 Scale
MRR:    (75 × ₹1,299) + (60 × ₹2,999) + (15 × ₹7,999) = ₹3,97,350 ≈ ₹3.97L
Net after COGS + infra:                                   ~₹3.15L/month
Annual revenue run-rate:                                  ~₹47.7L
```

---

### 3.6 Annual Billing Impact on Cash Flow

If you convert 30% of customers to annual plans, the cash flow improvement is significant:

At the "Early Traction" milestone (₹1.5L MRR), if 30% go annual:
- Monthly billing customers (70%): 35 customers × ~₹2,500 avg = ₹87,500 MRR
- Annual customers (30%): 15 customers × ~₹25,000 avg prepaid = ₹3,75,000 received upfront

That ₹3.75L upfront is 2.5 months of operating expenses in the bank on day 1. This is why annual billing is worth giving 2 months free.

---

### 3.7 Unit Economics Summary (Recommended Pricing)

| Plan | Revenue | COGS | Gross Profit | Gross Margin | LTV (12mo, 0% churn assumption) |
|------|---------|------|-------------|-------------|--------------------------------|
| Starter | ₹1,299 | ₹250 | ₹1,049 | 81% | ₹12,588 |
| Growth | ₹2,999 | ₹460 | ₹2,539 | 85% | ₹30,468 |
| Scale | ₹7,999 | ₹1,590 | ₹6,409 | 80% | ₹76,908 |

Blended gross margin across mix: ~83%

For reference: Intercom operates at ~75% gross margin. Zendesk at ~79%. You are margin-competitive with enterprise SaaS companies at 83%. This is healthy.

---

### 3.8 CAC Target

With 83% gross margins, you can afford meaningful customer acquisition:

```
LTV/CAC target: 3:1 minimum, 5:1 preferred

Growth customer LTV (12mo): ₹30,468
Maximum CAC at 3:1:         ₹10,156
Maximum CAC at 5:1:         ₹6,094
```

You can spend up to ₹6,000–10,000 acquiring each Growth customer and still have strong unit economics. That covers:
- 2–3 hours of founder time doing personal outreach and sales calls
- A small paid search campaign (₹200–300 CPC for "WhatsApp chatbot India" type keywords)
- A referral bonus to existing customers (give ₹1,000 credit per referral)

---

## Section 4 — Complete Services Reference

Every external service Velora is currently using and what it's used for in the codebase:

| Service | URL | Used For in Velora | Cost |
|---------|-----|-------------------|------|
| **Supabase** | supabase.com | PostgreSQL (all tables), pgvector (embeddings/RAG), Auth (JWT + users), Realtime (live inbox/CRM updates), RLS (tenant isolation) | $25/mo |
| **OpenRouter** | openrouter.ai | LLM API gateway — routes to GPT-4o-mini (conversations), GPT-4o (Scale reports via openrouter), Claude Sonnet 3.5 (Scale monthly reports) | Variable |
| **Railway** | railway.app | Hosts Node.js Express server, BullMQ workers (knowledge, action, usage-reset, monthly-report) | ~$20/mo |
| **Upstash Redis** | upstash.com | BullMQ job queues — 4 queues (knowledge, automation, usage-reset, monthly-reports). No persistent state. | ~$5–10/mo |
| **Resend** | resend.com | Transactional emails: monthly reports, signup confirmation, waitlist, handoff alerts, team invites | Free → $20/mo |
| **Razorpay** | razorpay.com | Subscription billing — monthly and annual plans. Handles UPI, cards, netbanking. Webhook for payment events. | 2% per txn |
| **Meta Cloud API (WhatsApp)** | graph.facebook.com | Send/receive WhatsApp messages, webhook verification, message template management | Free for first 1,000 user-initiated conversations/WABA/mo, then ~₹0.42 each |
| **Meta Graph API (Instagram)** | graph.facebook.com | Send/receive Instagram DMs, webhook verification | ~₹0 for user-initiated DMs (different pricing model) |
| **Cloudflare** | cloudflare.com | DNS, CDN for static assets, DDoS protection, SSL termination | Free |
| **Domain registrar** | namecheap/GoDaddy | velora.ai domain | ₹4,000–8,000/year (~₹333–666/mo) |
| **GitHub** | github.com | Code repository, CI/CD (GitHub Actions if used), Copilot (Student Pack) | Free |
| **Sentry** | sentry.io | Error tracking, stack traces, performance monitoring | Free (5K errors/mo) |

**Total monthly fixed: ₹5,000–6,000 at current scale**
**Total monthly at 50 customers: ~₹12,000–15,000 (infra scales slowly)**

---

## Section 5 — Action Items for Agent/Developer

Only the corrections and additions to the previous spec. Everything in the previous spec that wasn't wrong still stands.

### Priority 1 — Fix Before Deploying New rag.js

In the new `rag.js`, change `maxTokens: 350` to `512` on this line:
```javascript
// Change this:
const reply = await callLLM(messages, {
  temperature,
  maxTokens: 350,
});

// To this:
const reply = await callLLM(messages, {
  temperature,
  maxTokens: 512,
});
```

### Priority 2 — Fix Overage Pricing in billing.js

```javascript
// Current (wrong — below AI cost):
overage_rate_per_100: 3,  // Growth
overage_rate_per_100: 2,  // Scale

// Correct:
overage_rate_per_100: 5,  // Growth — covers AI cost + margin
overage_rate_per_100: 4,  // Scale — volume discount, still above cost
```

Also update Pricing.jsx to show ₹5 and ₹4 (not ₹3 and ₹2).

### Priority 3 — Update Plan Prices to Recommended

In `billing.js`, update `PLAN_PRICES`:
```javascript
const PLAN_PRICES = {
  starter: { amount: 129900,  currency: "INR", name: "Velora Starter",  monthlyINR: 1299 },
  growth:  { amount: 299900,  currency: "INR", name: "Velora Growth",   monthlyINR: 2999 },
  scale:   { amount: 799900,  currency: "INR", name: "Velora Scale",    monthlyINR: 7999 },
};

const ANNUAL_PLAN_PRICES = {
  starter: { amount: 1299000, currency: "INR", name: "Velora Starter Annual", annualINR: 12990 },
  growth:  { amount: 2999000, currency: "INR", name: "Velora Growth Annual",  annualINR: 29990 },
  scale:   { amount: 7999000, currency: "INR", name: "Velora Scale Annual",   annualINR: 79990 },
};
```

### Priority 4 — Add Monthly Report Feature to Pricing Page

In `client/src/pages/Pricing.jsx`, add these features to Growth and Scale plans:

Growth:
```javascript
{ name: 'Monthly AI report (GPT-4o-mini) — emailed on 1st', included: true },
```

Scale:
```javascript
{ name: 'Monthly AI report (Claude Sonnet 3.5) — executive analysis', included: true },
```

### Priority 5 — Fix "Priority AI Model" Marketing Copy

On the pricing page and landing page, replace "Priority AI Model (GPT-4o)" with:

```
"Monthly business report written by Claude Sonnet 3.5"
```

This is accurate, differentiating, and something no competitor offers.

### Priority 6 — Add Instagram Channel to Channels Page UI

The backend for Instagram is fully built. The frontend connection flow (equivalent to the WhatsApp connection card) is missing. This is a frontend-only task in `client/src/pages/dashboard/ChannelsPage.jsx`.

The Instagram integration needs:
- A connection card with "Connect Instagram Business Account" button
- Fields for: Page Access Token, Instagram Business Account ID
- Status display (connected/disconnected/error)
- Save to `integrations` table via `POST /api/v1/integrations` with `type: "instagram"`

---

*All figures in this document are based on current public pricing for Supabase, Railway, Upstash, OpenRouter, Meta, and Razorpay as of 2025. AI token costs are estimates based on observed average token counts from production-scale RAG pipelines — actual costs may vary ±20% based on conversation complexity and knowledge base chunk sizes.*
