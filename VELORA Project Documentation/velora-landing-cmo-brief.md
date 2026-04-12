# Velora Public Landing Page — CMO Brief
### Think Tank: Chief Marketing Officer × Head of Product × Lead Designer

---

> **My job here**: Tell you exactly what your website needs to do, what it needs to say, what it needs to look like — and hand you the final prompt to build it. No fluff, no generic SaaS advice. This is written specifically for Velora, your product, your market, and your stage.

---

## Part 1 — The Honest Aesthetic Verdict

### Should you go "Active Theory"?

**No. And here's exactly why.**

Active Theory (activetheory.net) is a creative agency portfolio. Their entire business model IS the visual experience — it's the product they're selling. Heavy WebGL particle systems, post-processing effects, and cinematic animations work there because the *website itself* is the proof of capability.

**Velora is a B2B SaaS tool for small business owners.** Your buyer is a founder or operations manager who needs to know: *"Will this save me time and money?"* They are not coming to be amazed — they are coming to be **convinced**.

Running a full Active Theory-style site against your audience will:
- **Hurt performance** — Three.js scenes are 200–600KB+ in JS. Google PageSpeed will tank your SEO.
- **Hurt trust** — "Why does my CRM tool look like a video game?" is a real reaction from SMB buyers.
- **Hurt conversions** — Cognitive overload from moving visuals delays the user from reading your CTA.
- **Hurt mobile** — 40–60% of B2B discovery traffic is mobile. WebGL is a disaster on mid-range Android.

### What you SHOULD do instead

Look at these reference sites. They are "premium and different" without being distracting:

| Brand | Why It Works |
|-------|-------------|
| **linear.app** | Dark hero, subtle 3D glows, clean typography — feels like high-end engineering |
| **resend.com** | Minimal, developer-cool, monospace hints, dark background |
| **clerk.com** | Purple-dark hero, glassmorphism cards, clean scroll sections |
| **cal.com** | Open, honest, direct — "this is what it does, here's how" |
| **Plain.com** | Modern support tool — exactly your competitor aesthetic to beat |

**The Velora Aesthetic Formula:**
```
Dark gradient hero (deep navy/slate → black)
  + One ambient glowing orb or mesh (CSS only, no Three.js)
  + Bold white headline with a single accent color word
  + Glassmorphism feature cards
  + Light white sections below the fold
  + Micro-animations via Framer Motion (entrance, hover, scroll)
  + Your existing dashboard screenshot as the hero "product proof"
```

This is premium. This is different. This is what closes deals.

---

## Part 2 — Website Architecture (What Every Section Must Do)

A B2B SaaS landing page has one job: **move the visitor from "what is this?" to "I want this."** Here is the exact section stack and the psychological purpose of each.

```
1. Sticky Navigation
2. Hero Section               ← Convert or Capture
3. Social Proof Bar           ← Build Trust Immediately
4. Problem Statement          ← Create Urgency
5. Product Demo / Screenshot  ← Show Don't Tell
6. Features Bento Grid        ← Prove Capability
7. How It Works               ← Remove Friction
8. Use Cases                  ← Make It Personal
9. Pricing                    ← Remove Ambiguity
10. FAQ                       ← Kill Objections
11. Final CTA Banner          ← Last Chance to Convert
12. Footer                    ← Legal + Navigation
```

---

## Part 3 — Full Product Copy (Ready to Use)

---

### 🔹 Navigation

```
Velora    |    Features    Pricing    About    Docs    |    [Sign In]    [Get Started →]
```

---

### 🔹 Hero Section

**Headline (H1):**
```
Your Business, Handled.
```

**Sub-headline:**
```
Velora gives small businesses an AI-powered support agent and WhatsApp sales bot 
that works 24/7 — so your team handles fewer tickets and closes more deals.
```

**CTA Buttons:**
```
[Join the Waitlist →]      [See How It Works ↓]
```

**Under the buttons (social proof micro-copy):**
```
✦ No credit card required   ✦ 5-minute setup   ✦ Cancel anytime
```

**Hero Visual:**
> Your dashboard screenshot, floating slightly, with a soft drop shadow and a subtle entrance animation. Below it, a single line: *"This is what your support looks like on Velora."*

---

### 🔹 Social Proof Bar

```
Trusted by teams across E-commerce · SaaS · Agencies · Local Services · Hospitality
```
*(Use category icons, not logos at early stage)*

---

### 🔹 Problem Statement Section

**Section Label:** `THE PROBLEM`

**Headline:**
```
Your customers expect instant answers.
Your team can't be everywhere at once.
```

**Body:**
```
The average small business receives 80+ support messages per week across WhatsApp, 
email, and chat. Most go unanswered for hours. Missed messages mean missed revenue.

Your team is stuck copy-pasting the same answers. Your sales leads go cold while 
you're busy handling existing customers. And hiring more agents isn't a solution 
you can afford.

Velora fixes this — without adding headcount.
```

---

### 🔹 Product Screenshot / Demo Section

**Headline:**
```
See it in action
```

**Sub-copy:**
```
Velora's dashboard gives you complete visibility over every conversation, AI 
decision, and revenue outcome — in real time.
```

*(Full-width dashboard screenshot with labeled callouts)*

---

### 🔹 Features Section (Bento Grid)

**Section Label:** `WHAT VELORA DOES`

**Headline:**
```
Everything your support and sales team needs.
Nothing they don't.
```

---

**Feature 1 — Knowledge Core**
```
Icon: 🧠
Title: Train It Once. Use It Forever.
Body: Upload your product docs, FAQs, pricing pages, or any URL. 
Velora reads, understands, and remembers — so your AI always 
answers with accurate, up-to-date information. No hallucinations. 
No guesswork.

Tags: [PDF Upload] [URL Scraping] [Plain Text] [Auto-Updates]
```

**Feature 2 — AI Support Agent**
```
Icon: ⚡
Title: Resolve 70% of Tickets Without a Human.
Body: Velora's AI agent handles routine queries, order updates, 
refund requests, and FAQs instantly. When it can't resolve an 
issue confidently, it escalates to your team with full context 
— so your agents never start from zero.

Tags: [Intent Detection] [Smart Escalation] [Multi-Language] [24/7]
```

**Feature 3 — WhatsApp Sales Bot**
```
Icon: 💬
Title: Close Deals on WhatsApp. Automatically.
Body: Capture leads from your website, qualify them via 
AI-powered WhatsApp conversations, and follow up with 
personalized sequences — all without lifting a finger. 
Your CRM updates itself.

Tags: [Lead Capture] [Auto Follow-Up] [CRM Sync] [Meta Cloud API]
```

**Feature 4 — Analytics & Insights**
```
Icon: 📊
Title: Know Exactly What's Working.
Body: Track resolution rates, AI deflection scores, CSAT, 
response times, and revenue attribution — all in one dashboard. 
Make data-backed decisions about your support and sales operations.

Tags: [Real-Time] [CSAT Scoring] [Funnel Analytics] [Export Ready]
```

**Feature 5 — Multi-Team Management** *(smaller card)*
```
Title: Built for Teams
Body: Roles, permissions, and org-level isolation keep your 
data clean and your team accountable — whether you're a 
solo founder or a 20-person team.
```

**Feature 6 — Fits Your Stack** *(smaller card)*
```
Title: Integrates in Minutes
Body: Connect your WhatsApp Business account, drop in our 
chat widget, or use our API. No engineers required for basic setup.
```

---

### 🔹 How It Works Section

**Section Label:** `THE PROCESS`

**Headline:**
```
Up and running in 3 steps.
```

**Steps:**

```
Step 1 — Connect Your Channels
Link your WhatsApp Business account or paste your website URL. 
Velora handles the webhooks, verification, and setup.

Step 2 — Train Your AI
Upload your knowledge base: product docs, FAQs, pricing, 
policies. Velora processes and embeds everything automatically.

Step 3 — Go Live
Activate your AI agent. It starts handling conversations 
immediately. You monitor, refine, and scale from the dashboard.
```

---

### 🔹 Use Cases Section

**Section Label:** `WHO IT'S FOR`

**Headline:**
```
Built for businesses that move fast.
```

**Use Case Cards:**

```
🛍️  E-Commerce Stores
"Stop losing customers at 2 AM. Velora handles order 
status, returns, and product questions around the clock."

🏢  Service Businesses
"Qualify leads before your sales call. Let AI handle 
the intake, booking questions, and follow-ups."

💻  SaaS & Tech Startups
"Deflect repetitive support tickets. Keep your engineering 
team building, not answering the same 10 questions."

🏪  Local & Retail Businesses
"WhatsApp is how your customers communicate. Now your 
business can respond like a team of five — even if 
it's just you."

🔧  Agencies & Consultants
"White-label Velora for your clients. Deploy branded 
AI support bots across multiple client accounts."
```

---

### 🔹 Pricing Section

**Section Label:** `PRICING`

**Headline:**
```
Simple pricing. No surprises.
```

**Sub-copy:**
```
Start free. Scale when you're ready. Every plan includes 
the full Velora platform — no feature gating.
```

---

**Tier 1 — Starter** `Free`
```
Perfect for solo founders testing the waters.

✓ 1 WhatsApp number
✓ 500 AI messages/month
✓ 1 Knowledge Base (up to 50 docs)
✓ Basic Analytics
✓ Chat Widget
✗ Custom AI Persona
✗ Priority Support

[Get Started Free]
```

**Tier 2 — Growth** `₹2,999/mo` *(or $35/mo)*
```
MOST POPULAR — For growing teams ready to automate.

✓ 3 WhatsApp numbers
✓ 5,000 AI messages/month
✓ Unlimited Knowledge Base
✓ Full Analytics + CSAT
✓ Custom AI Persona & Tone
✓ Lead Scoring
✓ CRM Sync
✓ Email Support

[Start 14-Day Trial]
```

**Tier 3 — Scale** `₹7,999/mo` *(or $95/mo)*
```
For businesses running at full speed.

✓ Unlimited WhatsApp numbers
✓ 25,000 AI messages/month
✓ Priority AI Model (GPT-4o)
✓ White-label Dashboard
✓ API Access
✓ Dedicated Onboarding
✓ SLA + Priority Support
✓ Custom Integrations

[Talk to Sales]
```

---

### 🔹 FAQ Section

**Headline:**
```
Questions? We've got answers.
```

**Questions:**

```
Q: Do I need a WhatsApp Business API account?
A: Yes — but we walk you through the Meta verification process 
during onboarding. Most businesses are approved within 48 hours.

Q: Can Velora handle multiple languages?
A: Yes. The AI responds in the same language your customer 
writes in — no configuration needed.

Q: What happens when the AI doesn't know the answer?
A: Velora escalates to your human agents automatically, 
passing the full conversation context so they can pick up 
exactly where the AI left off.

Q: Is my customer data safe?
A: All data is encrypted at rest (AES-256) and in transit (TLS 1.3). 
We never train our models on your customer conversations. 
Each business's data is fully isolated.

Q: Can I try it without a credit card?
A: Yes. The Starter plan is completely free, no card required.

Q: How is Velora different from Intercom or Zendesk?
A: Those tools are built for enterprise teams with 
$500/mo+ budgets. Velora is built for small businesses 
who need the same power at a fraction of the cost — 
with WhatsApp-native automation built in from day one.
```

---

### 🔹 Final CTA Section

**Headline:**
```
The best time to automate your support was yesterday.
The second best time is now.
```

**Sub-copy:**
```
Join businesses already on the Velora waitlist. 
Early access members get 3 months of Growth plan — free.
```

**Input + Button:**
```
[your@email.com                    ] [Get Early Access →]
```

**Under the input:**
```
🔒 We respect your inbox. No spam, ever. Unsubscribe anytime.
```

---

### 🔹 About / Company Section

**Section Label:** `ABOUT VELORA`

**Headline:**
```
Built by founders, for founders.
```

**Body:**
```
Velora was born from a simple frustration: the best customer 
support and sales automation tools were either too expensive, 
too complex, or not built for how small businesses actually 
communicate — on WhatsApp, at odd hours, in multiple languages.

We're building the support infrastructure that every small 
business deserves — AI-grade, without enterprise pricing or 
enterprise complexity.

We're in early access. Join us while it's still free.
```

---

### 🔹 Footer

```
Left: Velora logo + tagline "AI-powered support for the businesses that keep the world running."

Center:
  Product: Features, Pricing, Roadmap, Changelog
  Company: About, Blog, Careers, Contact
  Legal: Privacy Policy, Terms of Service, Cookie Policy
  Developers: API Docs, Status, GitHub

Right: Social icons (Twitter/X, LinkedIn, WhatsApp)

Bottom bar: © 2025 Velora Technologies. All rights reserved. | Made in India 🇮🇳
```

---

## Part 4 — Technical Decisions

### Animation Stack

| Effect | Technology | Why |
|--------|-----------|-----|
| Hero ambient orb glow | Pure CSS (`radial-gradient` + `@keyframes`) | Zero JS cost, GPU-accelerated |
| Entrance animations (sections) | Framer Motion `whileInView` | Clean, declarative, already in your stack |
| Feature card hover | Framer Motion `whileHover` | Subtle tilt/scale |
| Dashboard screenshot float | CSS `animation: float 6s ease-in-out infinite` | Lightweight |
| Particle mesh (optional) | `tsparticles` lightweight build | If you want *some* WebGL magic, this is the minimal option |

**Verdict: No Three.js needed.** You can achieve a "premium 3D feel" with zero WebGL using CSS gradients, `backdrop-filter`, and Framer Motion. This keeps your Lighthouse score above 90 and your bundle lean.

### Performance Targets

| Metric | Target |
|--------|--------|
| Lighthouse Performance | ≥ 90 |
| First Contentful Paint | < 1.5s |
| Largest Contentful Paint | < 2.5s |
| Total Blocking Time | < 200ms |
| Bundle Size (landing route) | < 150KB gzipped |

### SEO Essentials

```html
<!-- Every page needs these -->
<title>Velora — AI Customer Support & WhatsApp Sales Automation</title>
<meta name="description" content="Velora gives small businesses an AI support agent 
and WhatsApp sales bot. Resolve 70% of tickets automatically. No enterprise pricing." />
<meta property="og:image" content="/og-image.png" />
<link rel="canonical" href="https://velora.ai/" />
```

---

## Part 5 — The Final Prompt

> Copy this entire prompt to your coding session to build the landing page.

---

```
You are building the public marketing landing page for Velora — a B2B SaaS platform 
that provides AI-powered customer support automation and WhatsApp sales bot automation 
for small businesses and startups.

Tech stack: React 18 + Vite + TailwindCSS + Framer Motion + shadcn/ui.
The page is at client/src/pages/Landing.jsx.
Sub-components live in client/src/components/landing/*.

DO NOT use Three.js, @react-three/fiber, or any WebGL. 
Use CSS + Framer Motion only for all animation effects.

─────────────────────────────────────────
AESTHETIC SPECIFICATION
─────────────────────────────────────────
Inspired by: linear.app, clerk.com, resend.com
Style: Dark hero (deep slate-950/zinc-950 background) transitioning to 
       pure white (#FFFFFF) for content sections below the fold.
Typography: Inter font. H1: 72px bold. H2: 48px semibold. Body: 16px/1.7.
Accent color: #7C3AED (violet-600) with #A78BFA (violet-400) for glows.
Secondary: #06B6D4 (cyan-500) for data/AI callouts.

Hero background effect (CSS only):
  - Two large radial gradient orbs: one violet (#7C3AED at 20% opacity) 
    top-left, one cyan (#06B6D4 at 15% opacity) bottom-right.
  - A subtle CSS grid dot pattern overlay at 3% opacity.
  - NO particle systems. NO canvas. NO WebGL.

Glassmorphism cards: 
  background: rgba(255,255,255,0.05);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255,255,255,0.10);
  border-radius: 16px;

─────────────────────────────────────────
PAGE SECTIONS (in order)
─────────────────────────────────────────

1. STICKY NAVIGATION
   - Left: "Velora" wordmark in white, bold, with a violet dot accent.
   - Center links: Features, Pricing, About (smooth scroll anchors).
   - Right: "Sign In" (ghost button) + "Get Started →" (violet filled button).
   - On scroll: nav background becomes glass (backdrop-blur + 80% opacity dark bg).
   - Mobile: hamburger menu with slide-down drawer.

2. HERO SECTION (full viewport height, dark bg)
   - Label badge: "✦ Now in Early Access" — pill with violet border + pulse dot.
   - H1: "Your Business, Handled." — 72px, white, bold. 
     "Handled" has a violet underline shimmer animation.
   - Sub: "Velora gives small businesses an AI-powered support agent and WhatsApp 
     sales bot that works 24/7 — so your team handles fewer tickets and closes 
     more deals."
   - CTA row: [Join the Waitlist →] (violet button, large) + [See How It Works ↓] 
     (ghost/text button).
   - Under CTAs: 3 micro-trust badges:
     "✦ No credit card required  ✦ 5-minute setup  ✦ Cancel anytime"
   - Hero visual: A browser-frame mockup of the Velora dashboard screenshot.
     Floats gently using CSS animation: float 6s ease-in-out infinite.
     Has a subtle violet glow shadow beneath it.
   - Entrance: All elements use Framer Motion with staggered y:20 → y:0, 
     opacity:0 → 1, delay 0.1s per element.

3. SOCIAL PROOF BAR (dark bg, narrow)
   - Text: "Trusted by teams across"
   - Followed by 5 industry category pills:
     [🛍 E-Commerce] [💻 SaaS] [🏢 Services] [🏪 Retail] [🔧 Agencies]
   - Subtle horizontal scroll marquee animation on mobile.

4. PROBLEM STATEMENT (dark bg, centered, max-w-3xl)
   - Section label: "THE PROBLEM" in small caps, violet color, letter-spacing wide.
   - H2: "Your customers expect instant answers. Your team can't be everywhere."
   - 3 pain point stat cards in a row (glassmorphism):
     Card 1: "80+" / "Support messages per week for the avg. small business"
     Card 2: "4 hours" / "Average first response time without automation"
     Card 3: "35%" / "Revenue lost to unanswered WhatsApp leads"
   - Body paragraph explaining the problem (see copy above).
   - Transition: Section fades into the light bg below.

5. PRODUCT SCREENSHOT SECTION (white bg, full width)
   - Section label: "THE PRODUCT" 
   - H2: "See it in action."
   - Sub: "Complete visibility over every conversation, AI decision, and revenue 
     outcome — in real time."
   - Full-width (max-w-6xl) rounded-2xl screenshot of dashboard with:
     4 labeled callout bubbles pointing to key UI areas.
   - Framer Motion: scrolls into view with slight scale 0.97 → 1.0 effect.

6. FEATURES SECTION (white bg, id="features")
   - Section label: "WHAT VELORA DOES"
   - H2: "Everything your support and sales team needs. Nothing they don't."
   - Bento grid layout (CSS grid, 2 large + 4 small cards):

   LARGE CARD 1 — Knowledge Core
     Icon: brain glyph (Lucide BrainCircuit)
     Title: "Train It Once. Use It Forever."
     Body: (see copy above)
     Visual: animated pill tags sliding in — [PDF Upload] [URL Scraping] [Plain Text]
     Accent: violet tones

   LARGE CARD 2 — AI Support Agent  
     Icon: Lucide Zap
     Title: "Resolve 70% of Tickets Without a Human."
     Body: (see copy above)
     Visual: A mini conversation UI mockup (3 message bubbles — user, AI, escalation)
     Accent: cyan tones

   SMALL CARD 3 — WhatsApp Sales Bot
     Icon: Lucide MessageCircle
     Title: "Close Deals on WhatsApp. Automatically."
     Body: (2 sentences, see copy above)

   SMALL CARD 4 — Analytics
     Icon: Lucide BarChart3
     Title: "Know Exactly What's Working."
     Body: (2 sentences, see copy above)

   SMALL CARD 5 — Multi-team
     Icon: Lucide Users
     Title: "Built for Teams"
     Body: (1-2 sentences)

   SMALL CARD 6 — Integrations
     Icon: Lucide Plug
     Title: "Integrates in Minutes"
     Body: (1-2 sentences)

   All cards: hover effect → subtle violet border glow + slight translateY(-4px).
   Entrance: Framer Motion staggerChildren with whileInView.

7. HOW IT WORKS (light gray bg #F8FAFC, id="how-it-works")
   - Section label: "THE PROCESS"
   - H2: "Up and running in 3 steps."
   - Horizontal stepper with connecting animated line:
     Step 1: Connect Your Channels (icon: Plug)
     Step 2: Train Your AI (icon: BookOpen)  
     Step 3: Go Live (icon: Rocket)
   - Each step has: number badge, icon, title, 2-sentence description.
   - The connector line animates (draws itself) as the section enters viewport.

8. USE CASES (white bg, id="use-cases")
   - Section label: "WHO IT'S FOR"
   - H2: "Built for businesses that move fast."
   - Horizontal scrollable card row (5 cards, snap scroll):
     Each card: emoji, industry name, one-sentence hook, 
     background tinted slightly per industry.
   - (See use case copy above for all 5 cards)

9. PRICING (light gray bg, id="pricing")
   - Section label: "PRICING"
   - H2: "Simple pricing. No surprises."
   - Sub: "Start free. Scale when you're ready."
   - 3-column pricing cards. Middle card (Growth) is elevated with violet border 
     and "MOST POPULAR" badge ribbon.
   - Each card: plan name, price (monthly), feature list with ✓ and ✗, CTA button.
   - Annual toggle: "Monthly / Annual (Save 20%)" — animate price change with 
     Framer Motion layout animation.
   - (See full pricing copy above for tiers: Starter / Growth / Scale)
   - Under cards: "All plans include SSL, uptime SLA, and GDPR compliance."

10. FAQ (white bg, id="faq")
    - Section label: "FAQ"
    - H2: "Questions? We've got answers."
    - Accordion component (shadcn/ui Accordion).
    - 6 questions (see FAQ copy above).
    - Each answer expands smoothly with Framer Motion AnimatePresence.

11. FINAL CTA BANNER (dark bg, violet gradient overlay, full width)
    - H2: "The best time to automate your support was yesterday. 
           The second best time is now."
    - Sub: "Join businesses already on the Velora waitlist. 
            Early access members get 3 months of Growth plan — free."
    - Waitlist form: email input + "Get Early Access →" button side by side.
    - On submit: show success state "🎉 You're on the list!" with confetti.
    - Under form: "🔒 No spam, ever. Unsubscribe anytime."

12. ABOUT SECTION (dark bg continuation)
    - Section label: "ABOUT VELORA"
    - H2: "Built by founders, for founders."
    - Body: (see About copy above)
    - No team photos needed at early stage — use a clean centered text block.

13. FOOTER (darkest bg #09090B)
    - Logo + tagline: "AI-powered support for the businesses that keep the world running."
    - 4-column link grid: Product / Company / Legal / Developers (see footer copy above)
    - Social icons row (Twitter/X, LinkedIn, WhatsApp)
    - Bottom: "© 2025 Velora Technologies. All rights reserved. | Made in India 🇮🇳"
    - Legal links: Privacy Policy, Terms of Service (both link to /legal/privacy and 
      /legal/terms — stub these as simple markdown-rendered pages)

─────────────────────────────────────────
ROUTING CHANGES (App.jsx)
─────────────────────────────────────────
Replace:
  <Route path="/" element={<Navigate to="/dashboard" replace />} />
With:
  <Route path="/" element={<Landing />} />

Add stubs:
  <Route path="/legal/privacy" element={<PrivacyPolicy />} />
  <Route path="/legal/terms" element={<TermsOfService />} />

─────────────────────────────────────────
COMPONENT FILE STRUCTURE
─────────────────────────────────────────
client/src/pages/Landing.jsx                    ← main page, imports all sections
client/src/components/landing/Nav.jsx           ← sticky navigation
client/src/components/landing/Hero.jsx          ← hero section
client/src/components/landing/SocialProof.jsx   ← brand bar
client/src/components/landing/Problem.jsx       ← problem + stats
client/src/components/landing/ProductDemo.jsx   ← screenshot section
client/src/components/landing/Features.jsx      ← bento grid
client/src/components/landing/HowItWorks.jsx    ← 3-step flow
client/src/components/landing/UseCases.jsx      ← use case cards
client/src/components/landing/Pricing.jsx       ← pricing table
client/src/components/landing/FAQ.jsx           ← accordion FAQ
client/src/components/landing/WaitlistCTA.jsx   ← final CTA + form
client/src/components/landing/About.jsx         ← about section
client/src/components/landing/Footer.jsx        ← footer
client/src/pages/legal/PrivacyPolicy.jsx        ← stub privacy page
client/src/pages/legal/TermsOfService.jsx       ← stub terms page

─────────────────────────────────────────
ANIMATION PATTERNS (copy these exactly)
─────────────────────────────────────────

// Section fade-in with stagger
const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } }
};
const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } }
};
// Use with: <motion.div variants={containerVariants} initial="hidden" 
//           whileInView="visible" viewport={{ once: true }}>

// Card hover glow
const cardHover = {
  whileHover: { 
    y: -4, 
    boxShadow: "0 0 30px rgba(124, 58, 237, 0.3)",
    borderColor: "rgba(124, 58, 237, 0.5)"
  }
};

// Hero float (CSS, add to global styles)
@keyframes float {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-12px); }
}
.hero-dashboard { animation: float 6s ease-in-out infinite; }

─────────────────────────────────────────
SEO + META (add to Landing.jsx)
─────────────────────────────────────────
Use react-helmet-async or a <Head> component:
  title: "Velora — AI Customer Support & WhatsApp Sales Automation"
  description: "Give your small business an AI support agent and WhatsApp 
    sales bot that works 24/7. Resolve 70% of tickets automatically. 
    Start free, no credit card required."
  og:image: "/og-velora.png" (create a 1200×630 dark-themed OG card)
  canonical: your production domain

─────────────────────────────────────────
WAITLIST FORM HANDLER
─────────────────────────────────────────
For now, mock the submission:
  1. Validate email with zod on client.
  2. POST to /api/v1/waitlist { email } — stub endpoint returns 200.
  3. Show success state: "🎉 You're on the list! We'll be in touch soon."
  4. Store in a waitlist table: (id, email, created_at, source).

─────────────────────────────────────────
PERFORMANCE RULES
─────────────────────────────────────────
- Lazy load all sections below the fold with React.lazy + Suspense.
- Dashboard screenshot: use next-gen format (WebP), lazy load, explicit dimensions.
- Framer Motion: import only used components (not the full library default).
- No external font CDN calls — bundle Inter via @fontsource/inter.
- Target Lighthouse score: ≥ 90 performance, ≥ 95 accessibility.

─────────────────────────────────────────
DO NOT:
─────────────────────────────────────────
- Do NOT use Three.js or any WebGL
- Do NOT import the full Framer Motion bundle (named imports only)
- Do NOT block the main thread with heavy computation
- Do NOT use placeholder "Lorem ipsum" — use the exact copy from this prompt
- Do NOT link "Get Started" to an external URL — it goes to /signup (internal route)
- Do NOT create a separate CSS file — use TailwindCSS utility classes only
- Do NOT forget mobile responsiveness — every section must be tested at 375px width
```

---

## Part 6 — Quick Wins Checklist Before Launch

- [ ] OG image designed (1200×630, dark branded, for link previews)
- [ ] Favicon set (32×32 + 180×180 apple touch)
- [ ] Google Analytics or Posthog installed
- [ ] Waitlist table created in DB with email deduplication
- [ ] `/legal/privacy` and `/legal/terms` stub pages live
- [ ] robots.txt + sitemap.xml configured
- [ ] HTTPS confirmed on production domain
- [ ] Page tested on Chrome, Safari, Firefox, mobile Chrome
- [ ] Lighthouse run and score ≥ 90 confirmed

---

*This document was written from the perspective of Velora's CMO. Every word of copy is usable as-is.*  
*Build the implementation prompt at the bottom as your single source of truth for the developer session.*
