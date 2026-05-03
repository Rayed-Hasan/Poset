# Velora — Pricing Strategy & Financial Sustainability Model
### CMO + CFO Perspective | India-First B2B SaaS

---

> **The core question you're asking**: "How do we price Velora so that small businesses can afford it, we beat Intercom/Zendesk, AND we actually make money?" 
> This document answers that with real numbers.

---

## Part 1 — Kill the Free Tier. Here's Why.

You already sensed it — the free tier doesn't work for you. Let's prove it with math.

### What a free user actually costs you

```
Per free user (500 AI messages/month):

OpenRouter (GPT-4o-mini):
  Input:  500 msgs × 500 tokens  = 250,000 tokens × $0.15/1M = $0.038
  Output: 500 msgs × 300 tokens  = 150,000 tokens × $0.60/1M = $0.09
  OpenRouter markup (~15%):                                    + $0.019
  Subtotal AI:                                                  $0.147

Supabase (prorated per user):                                  $0.30
Redis / BullMQ (Upstash, prorated):                            $0.10
Hosting / Oracle Cloud (prorated per user):                    $0.20
Knowledge Base embeddings (50 docs × 2K tokens, one-time):     $0.002

TOTAL COST PER FREE USER PER MONTH:                           ~$0.95
(approx ₹79/month per free user)
```

**At 500 free users:** ₹39,500/month in costs. Revenue: ₹0.

Free tiers work when your COGS is near-zero (like Notion — documents are cheap). 
Your COGS is API calls. Every free user burns real money. **Don't do it.**

### What to do instead

Replace "Free Tier" with two things:

1. **7-day Free Trial** — full Growth plan access, no credit card required.  
   Cost to you: ~₹200 per trial user max. Worth it because conversion to paid is high when they've already used the product.

2. **Interactive Demo** — a live sandbox on your website with fake data.  
   Cost: ₹0. Visitors click around the actual dashboard UI with pre-loaded demo conversations. No real AI calls.

This is what Intercom, Crisp, and Plain all do. Demo = trust. Trial = conversion. Free tier = charity.

---

## Part 2 — Your Real Infrastructure Costs

### Fixed Monthly Costs (you pay these regardless of customer count)

| Service | Plan | Monthly Cost (INR) | Notes |
|---------|------|--------------------|-------|
| **Supabase** | Pro | ₹2,075 ($25) | 8GB DB, 250GB bandwidth, pgvector included |
| **Oracle Cloud (OCI)** | Always Free / Pay-as-you-go | ₹0-₹1,250 ($0-15) | Node.js backend + workers |
| **Upstash Redis** | Pay-as-you-go | ₹415 ($5) | BullMQ queues, session cache |
| **Domain (.ai or .com)** | Annual ÷ 12 | ₹125 ($1.5) | ~₹1,500/year |
| **Cloudflare** | Free | ₹0 | CDN, DDoS, DNS |
| **GitHub** | Student Pack | ₹0 | Free for you right now |
| **Sentry** | Free tier | ₹0 | 5K errors/month free |
| **Razorpay** | No fixed fee | ₹0 fixed | 2% per transaction only |
| **Meta WhatsApp API** | Free base | ₹0 fixed | Per-conversation pricing (see below) |

**Total Fixed Infrastructure: ~₹4,275/month (~$51)**

This is your floor. You need to earn at least ₹4,275/month to not lose money on infra alone. That's literally 2 paying customers on any plan.

---

### Variable Costs (per customer, per month)

These scale with usage. This is your true COGS.

#### OpenRouter / AI Costs

Using **GPT-4o-mini** as default (smart default — good enough for support, cheap):

```
Per 1,000 AI messages through OpenRouter:
  Input  (avg 500 tokens/msg): 500,000 tokens × $0.15/1M = $0.075
  Output (avg 300 tokens/msg): 300,000 tokens × $0.60/1M = $0.18
  OpenRouter surcharge (~15%):                             $0.038
  ─────────────────────────────────────────────────────────────────
  Cost per 1,000 messages:                                 ~$0.293
  Cost per 1,000 messages in INR:                          ~₹24.4

Per 5,000 AI messages (Growth plan limit):                 ~₹122/month
Per 1,000 AI messages (Starter plan limit):                ~₹24/month
Per 20,000 AI messages (Scale plan limit):                 ~₹488/month
```

GPT-4o-mini is genuinely good for 90% of support queries. Reserve GPT-4o (10× costlier) 
only for Scale plan or as a paid add-on.

#### WhatsApp Business API (Meta Cloud API)

Meta's pricing is **conversation-based**, not message-based. A conversation = 24-hour window.

```
India pricing (as of 2025):
  User-initiated conversations:     FREE for first 1,000/month per WABA number
                                    $0.0050 after that (~₹0.42 each)
  Business-initiated conversations: $0.0147 each (~₹1.23 each)

Reality for a small business customer:
  ~300 conversations/month total
  200 user-initiated (₹0 — within free 1K)
  100 business-initiated (outbound follow-ups): 100 × ₹1.23 = ₹123/month

Conservative WhatsApp COGS per Growth customer: ₹50–150/month
```

The first 1,000 user-initiated conversations per WABA per month are completely free. 
This is a huge advantage — most of your SMB customers won't exceed it.

#### Supabase Storage (Knowledge Base embeddings)

```
Vector embeddings (text-embedding-3-small via OpenAI):
  Cost: $0.02 per 1 million tokens
  Average doc: ~1,500 tokens
  100 docs: 150,000 tokens = $0.003 = ₹0.25 ONE-TIME per customer upload

This is essentially free. Ignore it in your pricing model.
```

#### Razorpay Transaction Fees

```
Razorpay charges 2% per successful transaction (capped at certain thresholds).
On ₹1,299/month plan:   ₹25.98 fee → you net ₹1,273
On ₹2,499/month plan: ₹49.98 fee → you net ₹2,449
On ₹5,999/month plan: ₹119.98 fee → you net ₹5,879

Factor this into margin calculations. Not a killer — just account for it.
```

---

## Part 3 — The Pricing Model (Rebuilt From Scratch)

### Your Competitive Landscape

| Product | Starts At | WhatsApp Native | AI Built-in | India-Optimized |
|---------|-----------|-----------------|-------------|-----------------|
| Intercom | $74/month | No | Yes (extra $) | No |
| Zendesk Suite | $55/agent/month | No | Yes (extra $) | No |
| Freshdesk | $15/agent/month | Add-on | Limited | Partial |
| Tidio | $29/month | No | Yes | No |
| Respond.io | $79/month | Yes | Yes | No |
| **Velora** | **₹2,999/month** | **Yes, native** | **Yes, included** | **Yes** |

Your weapon: **WhatsApp-native + AI-included + India pricing**. No one else does all three.

---

### Recommended Pricing Tiers

#### Tier 1 — Starter `₹1,299/month`

**Who it's for:** Solo founders, very small teams testing automation for the first time.

```
Included:
  ✓ 1,000 AI messages/month
  ✓ 1 WhatsApp Business number
  ✓ Knowledge Base — up to 25 documents
  ✓ 1 AI Persona
  ✓ Basic Analytics (last 30 days)
  ✓ Chat Widget (website embed)
  ✓ 2 team seats
  ✓ Email support (48hr response)
  
Not included:
  ✗ Lead scoring
  ✗ CRM sync
  ✗ Custom AI tone/persona advanced settings
  ✗ API access
  ✗ Overage allowed (hard cap — upgrade prompt)

Trial: 14 days free, no card required
```

**Your unit economics on Starter:**
```
Revenue:          ₹1,299/month
Razorpay (2%):   -₹26
AI cost (1K msg): -₹24
WhatsApp:         -₹50 (conservative)
Infra (shared):  -₹100 (prorated infra cost at 50 customers)
─────────────────────────────────────────
Gross Profit:     ₹1,099/month per customer
Gross Margin:     ~80%
```

---

#### Tier 2 — Growth `₹2,499/month` ⭐ PUSH THIS ONE

**Who it's for:** Growing businesses that are ready to automate seriously. This is your money-maker.

```
Included:
  ✓ 5,000 AI messages/month
  ✓ 3 WhatsApp Business numbers
  ✓ Unlimited Knowledge Base documents
  ✓ 3 AI Personas (custom tone, language, escalation rules)
  ✓ Full Analytics + CSAT scoring
  ✓ Lead Scoring
  ✓ CRM Sync (basic — contact + conversation export)
  ✓ 5 team seats
  ✓ Priority AI routing
  ✓ Email + Chat support (24hr response)
  ✓ Overage: ₹3/100 messages after limit

Trial: 14 days free, no card required
```

**Your unit economics on Growth:**
```
Revenue:          ₹2,499/month
Razorpay (2%):   -₹50
AI cost (5K msg): -₹122
WhatsApp:         -₹150 (3 numbers, more active)
Infra (shared):  -₹150
─────────────────────────────────────────
Gross Profit:     ₹2,027/month per customer
Gross Margin:     ~81%
```

---

#### Tier 3 — Scale `₹5,999/month`

**Who it's for:** Established businesses, agencies managing multiple clients, higher volume.

```
Included:
  ✓ 20,000 AI messages/month
  ✓ Unlimited WhatsApp numbers
  ✓ Unlimited Knowledge Base + Auto-sync (URL re-scrape weekly)
  ✓ Unlimited AI Personas
  ✓ GPT-4o priority (smarter AI, not just mini)
  ✓ Full Analytics + Revenue Attribution
  ✓ Advanced Lead Scoring + Funnel Analytics
  ✓ Full CRM Sync + Webhooks
  ✓ API Access (REST)
  ✓ 15 team seats
  ✓ White-label dashboard (remove Velora branding)
  ✓ Dedicated onboarding call
  ✓ Priority support (4hr response SLA)
  ✓ Overage: ₹2/100 messages after limit (cheaper per unit at scale)

Trial: 14 days free, no card required (or book a demo call instead)
```

**Your unit economics on Scale:**
```
Revenue:           ₹5,999/month
Razorpay (2%):    -₹120
AI cost (20K msg): -₹488 (mix of mini + GPT-4o for Scale)
WhatsApp:          -₹400 (higher volume, biz-initiated)
Infra (dedicated): -₹300 (slightly more DB/compute)
─────────────────────────────────────────
Gross Profit:      ₹4,691/month per customer
Gross Margin:      ~78%
```

---

### The Overage Model (Your Hidden Revenue Engine)

This is critical and most SaaS founders miss it. Instead of cutting off customers at the limit:

```
Starter overage:  Hard cap (they must upgrade — creates upgrade pressure)
Growth overage:   ₹3 per 100 messages after 5,000 (small, feels fair)
Scale overage:    ₹2 per 100 messages after 20,000 (rewards loyalty)
```

A Growth customer using 7,000 messages/month pays:
`₹2,499 + (2,000 ÷ 100 × ₹3) = ₹2,499 + ₹60 = ₹2,559`

You earn ₹60 more. They feel fairly treated. Win-win.

---

## Part 4 — Break-Even & Survival Numbers

### What you need to cover your fixed infra (₹4,275/month)

```
With only Starter customers (₹805 gross profit each): Need 6 customers
With only Growth customers (₹2,027 gross profit each): Need 3 customers
Mixed (2 Starter + 2 Growth):  ₹1,610 + ₹4,054 = ₹5,664 → covered ✓
```

**You break even on infrastructure with literally 3 paying customers.** That's extremely achievable.

### MRR Milestones

```
Stage         Customers          MRR           Monthly Profit (after infra + COGS)
──────────────────────────────────────────────────────────────────────────────────
Survival      5 Growth           ₹12,495       ₹5,860
Ramen         10 Growth          ₹24,990       ₹16,000
Early Traction 20 mixed          ₹40,000       ₹28,000
Product-Market Fit 50 mixed      ₹1,00,000     ₹72,000
Growth Stage  100 mixed          ₹2,00,000     ₹1,50,000
```

At 50 paying customers with average plan ₹2,000/month = ₹1L MRR.  
After COGS and infra: ~₹72,000/month in your pocket. That's a real salary.

---

## Part 5 — Annual Billing Discount (Important for Cash Flow)

Offer annual billing at **2 months free** (effectively 16.7% discount):

```
Starter Annual:  ₹1,299 × 10  = ₹12,990/year  (instead of ₹15,588)
Growth Annual:   ₹2,499 × 10 = ₹24,990/year (instead of ₹29,988)
Scale Annual:    ₹5,999 × 10 = ₹59,990/year (instead of ₹71,988)
```

Why this matters for you: Annual customers pay upfront. When someone pays ₹24,990 in January, 
you have 10 months of runway instantly. Cash flow is oxygen for a solo founder.

**Target: 30% of customers on annual billing by month 6.**

---

## Part 6 — Full Competitor Price Comparison (Updated)

```
                    Velora         Tidio       Freshdesk    Intercom    Zendesk
                    ──────         ─────       ─────────    ────────    ───────
Entry price/mo      ₹2,999 ($36)    $29          $15/agent    $74         $55/agent
WhatsApp native     ✓              ✗            Add-on       ✗           Add-on
AI included         ✓              ✓ (limited)  Limited      ✓ (extra)   ✓ (extra)
India pricing       ✓              ✗            Partial      ✗           ✗
Hindi/regional AI   ✓ (planned)   ✗            ✗            ✗           ✗
Knowledge Base      ✓              Limited      ✓            ✓           ✓
Lead scoring        ✓ Growth+      ✗            Paid add-on  ✓ (higher)  Paid add-on
```

**You are 6× cheaper than Intercom at entry.** And you have WhatsApp. Use this loudly.

---

## Part 7 — What to Put on the Website (Revised Pricing Section Copy)

### Section Headline:
```
Pricing that makes sense for real businesses.
```

### Sub-copy:
```
We built Velora because Intercom costs more than some businesses make in a day. Start your 7-day free trial — no credit card, no commitment, full access.
```

### The "No Free Tier" Explanation (honest, on the pricing page):
```
Why no free plan?
We don't offer a free tier because we'd rather give you the real 
product free for 14 days than a crippled version forever. 
Your trial includes everything — no feature locks, no fake limits.
```

This is actually a trust signal, not a weakness. It says: "we're a real business, not a VC-funded freemium trap."

---

## Part 8 — Summary: The Decisions You Need to Make

| Decision | Recommendation | Reason |
|----------|---------------|--------|
| Free tier | ❌ Remove it | Costs ₹79/user/month, zero revenue |
| Free trial | ✅ 14 days, no card | Industry standard, high conversion |
| Demo mode | ✅ Interactive sandbox | Zero cost, high trust |
| Starter price | ₹1,299/month | Psychological barrier is low, covers COGS with margin |
| Growth price | ₹2,499/month | 81% gross margin, your core revenue driver |
| Scale price | ₹5,999/month | Still 4-8× cheaper than Intercom, high margin |
| AI model | GPT-4o-mini default | 10× cheaper than GPT-4o, quality is sufficient for support |
| Annual discount | 2 months free (16.7%) | Cash flow, reduces churn |
| Overage pricing | ₹3/100 msgs (Growth) | Captures heavy users, feels fair |
| WhatsApp cost | Passed to customer | Within Meta's free tier for most SMBs |
| Payment processor | Razorpay | 2% fee, INR native, UPI support |
| Hosting | Oracle Cloud (OCI) | $0-20/month, scales cleanly |
| Database | Supabase Pro ($25) | Handles first 100+ customers easily |

---

## Website Aesthetic Update

As requested: **Cream / Black / White — Minimal.**

```
Background:    #FAFAF8 (warm off-white / cream) — main
Surface cards: #FFFFFF (pure white) with subtle border #E5E5E5
Text primary:  #0A0A0A (near-black, not pure black — easier on eyes)
Text secondary:#6B6B6B (warm gray)
Accent:        #0A0A0A (black) — used for CTAs, highlights
Hover accent:  #171717
Links:         #0A0A0A with underline on hover

NO gradients. NO colors. Minimalist glassmorphism. 
Just typography, whitespace, and precision.
```

**Reference brands for this exact aesthetic:**
- **linear.app** (their light mode) — the gold standard
- **loom.com** — cream tones, editorial feel
- **craft.do** — warm white, clean type
- **arc.net** — minimal, intentional

**Typography rules:**
```
Font: Geist (Vercel's font, free) or Inter
H1: 64px, weight 700, tracking -0.03em (tight)
H2: 40px, weight 600, tracking -0.02em
Body: 16px, weight 400, line-height 1.75
Labels: 11px, weight 600, tracking 0.1em, UPPERCASE
```

**The vibe**: Feels like a well-designed PDF. Every element earns its place. No noise.

This aesthetic actually **converts better** for B2B because it communicates:
confidence, clarity, and "we don't need to shout."

---

*Numbers in this model are based on current OpenRouter, Meta, Supabase, Oracle Cloud, and Razorpay public pricing as of 2025. Re-validate before launch as API pricing changes.*
