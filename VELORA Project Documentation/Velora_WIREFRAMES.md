# Velora — Wireframes & Design Documentation

> These are text-based wireframe specifications. Use Figma, Excalidraw, or Whimsical to render visual wireframes from these specs.

---

## 1. Design System

### 1.1 Color Palette

| Token | Hex | Usage |
|---|---|---|
| `--brand-primary` | `#6C63FF` | Primary buttons, active nav, accents |
| `--brand-dark` | `#1A1A2E` | Headings, sidebar bg |
| `--brand-accent` | `#E040FB` | Highlights, badges, lead score |
| `--surface-1` | `#F8F7FF` | Page background |
| `--surface-2` | `#FFFFFF` | Cards, panels |
| `--surface-3` | `#EEF0FF` | Input backgrounds, callouts |
| `--text-primary` | `#1A1A2E` | Body text |
| `--text-secondary` | `#5C5F70` | Labels, captions |
| `--border` | `#D0D3E8` | Card borders, dividers |
| `--success` | `#28A745` | Success states |
| `--warning` | `#F0AD4E` | Warnings, overage alerts |
| `--danger` | `#DC3545` | Errors, danger zone |

### 1.2 Typography

| Role | Font | Size | Weight |
|---|---|---|---|
| Display | Inter | 32–48px | 700 |
| Heading 1 | Inter | 24px | 700 |
| Heading 2 | Inter | 18px | 600 |
| Body | Inter | 14px | 400 |
| Caption | Inter | 12px | 400 |
| Code / mono | JetBrains Mono | 13px | 400 |

### 1.3 Spacing Scale (px)

`4 · 8 · 12 · 16 · 24 · 32 · 48 · 64`

### 1.4 Component Standards

- **Border radius:** 8px (cards), 6px (inputs/buttons), 4px (badges)
- **Shadow:** `0 2px 8px rgba(26,26,46,0.08)` for cards
- **Button heights:** 36px (sm), 44px (md), 52px (lg)
- **Sidebar width:** 240px (expanded), 64px (collapsed)

---

## 2. Screen Wireframes

---

### 2.1 Landing / Signup Page

```
┌─────────────────────────────────────────────────────────────┐
│  [Logo] Velora              [Login]  [Start Free Trial →]   │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│         AI Sales Agent for WhatsApp & Web Chat             │
│    Deploy in 30 minutes. Close sales while you sleep.      │
│                                                             │
│         [ Start Free Trial — No credit card ]              │
│                                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │ 24/7 Support │  │ Lead Capture │  │ Sales Agent  │     │
│  │    Automated │  │  Auto-CRM    │  │  WhatsApp AI │     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
│                                                             │
│  [Demo video / product screenshot]                          │
│                                                             │
│  Pricing: ₹1,299 · ₹2,999 · ₹7,999                                  │
└─────────────────────────────────────────────────────────────┘
```

---

### 2.2 Signup Flow

**Step 1 — Account**
```
┌──────────────────────────────────────┐
│  Create your Velora account          │
│                                      │
│  [G] Continue with Google            │
│  ─────────── or ───────────          │
│  Email: [________________________]   │
│  Password: [____________________]    │
│  Confirm: [_____________________]    │
│                                      │
│  [ Create Account → ]                │
│                                      │
│  Already have an account? Log in     │
└──────────────────────────────────────┘
```

**Step 2 — Email Verification**
```
┌──────────────────────────────────────┐
│  Check your email                    │
│                                      │
│  We sent a link to ray@example.com   │
│                                      │
│  [Open Gmail] [Resend email]         │
└──────────────────────────────────────┘
```

**Step 3 — Create Workspace**
```
┌──────────────────────────────────────┐
│  Set up your workspace               │
│                                      │
│  Business name: [________________]   │
│  Workspace URL: velora.app/[slug]    │
│                                      │
│  [ Continue → ]                      │
└──────────────────────────────────────┘
```

**Step 4 — Choose Plan**
```
┌─────────────────────────────────────────────────────────────┐
│  Choose your plan                                           │
│                                                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │
│  │  Starter    │  │  Growth ★  │  │    Scale      │        │
│  │   ₹1,299/mo   │  │   ₹2,999/mo   │  │   ₹7,999/mo   │        │
│  │             │  │  ← Selected │  │             │        │
│  │ 1 bot       │  │ 3 bots      │  │ Unlimited   │        │
│  │ Web only    │  │ + WhatsApp  │  │ + API       │        │
│  │ 500 convos  │  │ 3K convos   │  │ Unlimited   │        │
│  │             │  │ Sales Agent │  │             │        │
│  │[Start Free] │  │[Start Free] │  │[Start Free] │        │
│  └─────────────┘  └─────────────┘  └─────────────┘        │
│                                                             │
│  All plans include 7-day free Trial                        │
└─────────────────────────────────────────────────────────────┘
```

---

### 2.3 Dashboard — Overview

```
┌──────────────────────────────────────────────────────────────┐
│ ≡ Velora       [Workspace: Acme Store ▼]      [Bell] [Avatar]│
├─────────┬────────────────────────────────────────────────────┤
│         │  Good morning, Ray 👋                              │
│ 🏠 Home │                                                    │
│ 📥 Inbox│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌───────┐│
│ 🧠 Train│  │   247    │ │   38     │ │   72%    │ │  2.1s ││
│ ⚡ Auto │  │ Convos   │ │ Leads    │ │Resolution│ │Avg RT ││
│ 👥 CRM  │  │ Today    │ │ This wk  │ │ Rate     │ │       ││
│ 🔌 Chan │  └──────────┘ └──────────┘ └──────────┘ └───────┘│
│ 💳 Bill │                                                    │
│ ⚙️ Set  │  Onboarding (3/5 complete)                        │
│         │  [████████░░] 60%                                  │
│         │  ✅ Created bot  ✅ Added KB  ✅ Customized        │
│         │  ○ Install widget  ○ Connect WhatsApp             │
│         │                                                    │
│         │  Recent Activity                                   │
│         │  • New lead: Sarah K. — "interested in pricing"   │
│         │  • Handoff requested — conversation #2847         │
│         │  • Bot resolved 14 queries in last hour           │
└─────────┴────────────────────────────────────────────────────┘
```

---

### 2.4 Inbox — Conversation View

```
┌─────────┬──────────────────────┬──────────────────────────┐
│ SIDEBAR │  CONVERSATION LIST   │  CONVERSATION THREAD     │
│         │                      │                          │
│         │  🔍 Search...        │  Sarah K. — WhatsApp     │
│         │                      │  Started 14 min ago      │
│         │  ┌──────────────────┐│  ────────────────────    │
│         │  │● Sarah K.        ││                          │
│         │  │  "interested in  ││  👤 Hi, what's the price?│
│         │  │   pricing" 2m    ││                          │
│         │  └──────────────────┘│  🤖 Our plans start at   │
│         │  ┌──────────────────┐│  $99/month for the full  │
│         │  │  John D.         ││  suite. Would you like   │
│         │  │  "refund policy" ││  me to send pricing PDF? │
│         │  │  15m             ││                          │
│         │  └──────────────────┘│  👤 Yes please, also is  │
│         │                      │  there a free trial?     │
│         │  Filter: [All ▼]     │                          │
│         │  [Active][Resolved]  │  🤖 Absolutely! We offer │
│         │  [Handed off]        │  a 7-day free trial...   │
│         │                      │                          │
│         │                      │  ────────────────────    │
│         │                      │  [🤝 Take Over] [✓ Resolve]
│         │                      │  Lead: Sarah K. [Score:72]│
└─────────┴──────────────────────┴──────────────────────────┘
```

---

### 2.5 AI Training — Knowledge Base

```
┌─────────┬───────────────────────────────────────────────────┐
│ SIDEBAR │  AI Training                                       │
│         │                                                   │
│         │  [Upload Document] [Add URL] [Add FAQ Entry]      │
│         │                                                   │
│         │  KB Health: ████████░░ 82% coverage              │
│         │  Documents: 12 / 50  (Starter plan)              │
│         │                                                   │
│         │  ┌─────────────────────────────────────────────┐ │
│         │  │ 📄 product-catalog.pdf          ● Ready    │ │
│         │  │    47 chunks · Uploaded 2d ago  [Delete]   │ │
│         │  ├─────────────────────────────────────────────┤ │
│         │  │ 🌐 https://mystore.com/faq      ● Ready    │ │
│         │  │    23 chunks · 8 pages scraped  [Delete]   │ │
│         │  ├─────────────────────────────────────────────┤ │
│         │  │ 📄 refund-policy.docx          ⟳ Indexing │ │
│         │  │    Processing...                            │ │
│         │  └─────────────────────────────────────────────┘ │
└─────────┴───────────────────────────────────────────────────┘
```

---

### 2.6 CRM — Leads Table

```
┌─────────┬───────────────────────────────────────────────────┐
│ SIDEBAR │  CRM — Leads                          [Export CSV]│
│         │                                                   │
│         │  🔍 Search leads...   [Status ▼] [Channel ▼]     │
│         │                                                   │
│         │  ┌──────┬────────┬───────┬────────┬──────┬─────┐ │
│         │  │ Name │Contact │Channel│ Status │Score│ Date│ │
│         │  ├──────┼────────┼───────┼────────┼──────┼─────┤ │
│         │  │Sarah │+91 9xx │  WA  │  New  │  72  │2h   │ │
│         │  │John  │j@ex.com│ Web  │Contacted│ 45  │1d   │ │
│         │  │Priya │+91 8xx │  WA  │Qualified│ 88 🔥│3d  │ │
│         │  └──────┴────────┴───────┴────────┴──────┴─────┘ │
│         │                                                   │
│         │  Pipeline View:                                   │
│         │  [New: 12] [Contacted: 8] [Qualified: 5]         │
│         │  [Proposal: 3] [Converted: 14] [Lost: 6]         │
└─────────┴───────────────────────────────────────────────────┘
```

---

### 2.7 Channels — WhatsApp Connection

```
┌─────────┬───────────────────────────────────────────────────┐
│ SIDEBAR │  Channels                                         │
│         │                                                   │
│         │  ┌─────────────────────────────────────────────┐ │
│         │  │  💬 Website Chat Widget           ● Active  │ │
│         │  │  Install on your website                    │ │
│         │  │  [Customize] [Get Embed Code]               │ │
│         │  └─────────────────────────────────────────────┘ │
│         │                                                   │
│         │  ┌─────────────────────────────────────────────┐ │
│         │  │  📱 WhatsApp Business           ○ Connect  │ │
│         │  │  Connect your WhatsApp Business number      │ │
│         │  │  to enable AI sales automation              │ │
│         │  │                                             │ │
│         │  │  [Connect via Meta Business Manager →]      │ │
│         │  │                                             │ │
│         │  │  Requires: Growth or Scale plan               │ │
│         │  └─────────────────────────────────────────────┘ │
└─────────┴───────────────────────────────────────────────────┘
```

---

### 2.8 Billing Page

```
┌─────────┬───────────────────────────────────────────────────┐
│ SIDEBAR │  Billing                                          │
│         │                                                   │
│         │  Current Plan: Growth  •  ₹2,999/month              │
│         │  Next billing: April 1, 2025                     │
│         │  Status: ● Active                                │
│         │                                                   │
│         │  Usage this month:                               │
│         │  Conversations: [██████████░░░░░] 2,100 / 3,000  │
│         │                                                   │
│         │  [Upgrade to Pro →]                              │
│         │                                                   │
│         │  Invoices:                                        │
│         │  Mar 2025  ₹2,999.00  ✓ Paid  [PDF]                │
│         │  Feb 2025  ₹2,999.00  ✓ Paid  [PDF]                │
│         │                                                   │
│         │  [Manage Payment Method] [Cancel Subscription]   │
└─────────┴───────────────────────────────────────────────────┘
```

---

### 2.9 Widget — Embedded Chat

```
                    ┌──────────────────────────┐
                    │ 🤖  Acme Support          │
                    │  Typically replies in <1m │
                    ├──────────────────────────┤
                    │                          │
                    │  Hi! 👋 How can I help   │
                    │  you today?              │
                    │                          │
                    │        ┌────────────────┐│
                    │        │What's the price│││
                    │        │ for the Pro    │││
                    │        │ plan?          │││
                    │        └────────────────┘│
                    │                          │
                    │  Our Scale plan is ₹7,999/mo  │
                    │  and includes unlimited  │
                    │  conversations + API...  │
                    │                          │
                    ├──────────────────────────┤
                    │  [Type a message...]  [→]│
                    └──────────────────────────┘
                                          [💬]  ← launcher
```

---

## 3. User Flow Diagrams

### 3.1 Signup → First Bot Deployed

```
[Landing] → [Signup Form] → [Email Verify] → [Create Workspace]
    → [Choose Plan] → [Payment] → [Dashboard + Checklist]
    → [Create Bot] → [Upload KB] → [Customize Widget]
    → [Copy Embed Code] → [Paste on Website] → ✅ ACTIVATED
```

### 3.2 WhatsApp Sales Agent Flow

```
Customer sends WhatsApp message
         ↓
Meta Webhook → /api/webhooks/whatsapp
         ↓
Route to workspace (phone_number_id lookup)
         ↓
Intent Classification (LLM → JSON)
         ↓
         ├─ intent: greeting → Welcome + ask how to help
         ├─ intent: product_inquiry → RAG retrieval + product info
         ├─ intent: price_check → Price + value anchor + soft close
         ├─ intent: objection → Empathize + reframe + reassure
         ├─ intent: ready_to_buy → Collect contact + escalate
         ├─ intent: support → Support RAG response
         └─ intent: off_topic → Redirect to business topics
         ↓
Sales Stage Update (awareness → interest → consideration → intent → purchase)
         ↓
Lead Score Update (1–100)
         ↓
[Score ≥ 80?] → YES → Notify human agent → Human takes over
              → NO  → Send AI reply via Meta API
```

### 3.3 Human Takeover Flow

```
[AI Conversation Active]
         ↓
[Agent clicks "Take Over" in Inbox]
         ↓
conversation.status = handed_off
AI suspended for this conversation
         ↓
[Agent types manually in Inbox]
         ↓
[Agent clicks "Hand Back to AI"]
         ↓
conversation.status = active
AI resumes with full history context
```
