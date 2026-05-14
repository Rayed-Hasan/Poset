# Velora — Market Requirements Document (MRD)

| Version | 1.0 | Owner | Product / GTM Team |
|---|---|---|---|

---

## 1. Market Overview

### 1.1 Market Definition

**Primary Market:** AI-powered customer communication tools for small and medium businesses (SMBs)  
**Specific Niche:** WhatsApp-first AI support + sales automation, priced for businesses with < 50 employees

### 1.2 Market Size

| Segment | Size | Source |
|---|---|---|
| Global conversational AI market (2024) | ~$12B | Grand View Research |
| Projected market size (2030) | $32B | Grand View Research |
| CAGR | ~25% | Industry consensus |
| WhatsApp Business users | 200M+ businesses | Meta |
| SMBs actively using WhatsApp for sales | est. 50M+ | Estimated |
| TAM (addressable with Velora) | ~₹2,000Cr | Calculated: 50M × ₹40,000 ARPU |
| SAM (reachable with current channels) | ~₹200Cr | 10% of TAM in target regions |
| SOM (realistic Year 1) | ~₹60L | 150 customers × ₹4,000 ARPU |

### 1.3 Target Geographies (Priority Order)

1. **India** — Largest WhatsApp market; massive SMB density; English-comfortable tech adopters
2. **Southeast Asia** (Indonesia, Philippines, Vietnam) — WhatsApp dominant; high mobile commerce
3. **Latin America** (Brazil, Mexico) — WhatsApp primary business channel; growing e-commerce
4. **Middle East & Africa** — Emerging market, high WhatsApp penetration
5. **UK / Europe** — English-speaking; higher ARPU; GDPR compliance required

---

## 2. Target Customer Segments

### 2.1 Primary Segment — D2C & Retail SMBs

| Attribute | Detail |
|---|---|
| Business type | Online stores, fashion brands, food, beauty, home goods |
| Size | 1–20 employees |
| Revenue | ₹10L–₹50L annual |
| Primary channel | Instagram + WhatsApp for sales |
| Pain | Can't respond to 50+ daily WhatsApp inquiries; losing leads |
| Willingness to pay | ₹1,299–₹2,999/month if saves > 3 hours/week |
| Decision maker | Owner / founder (self-service purchase) |

### 2.2 Secondary Segment — Startups & SaaS

| Attribute | Detail |
|---|---|
| Business type | B2B SaaS, digital products, apps |
| Size | 2–50 employees |
| Revenue | $100K–$2M ARR |
| Pain | Support load growing faster than team; Intercom too expensive |
| Willingness to pay | $49–$99/month |
| Decision maker | Founder or Head of Product |

### 2.3 Tertiary Segment — Digital Marketing Agencies

| Attribute | Detail |
|---|---|
| Business type | Agencies managing client communication |
| Size | 5–50 employees |
| Client count | 5–30 clients |
| Pain | Managing WhatsApp for multiple clients manually |
| Need | Multi-workspace dashboard; white-label option |
| Willingness to pay | Custom agency pricing |

---

## 3. Competitive Landscape

### 3.1 Competitor Matrix

| Product | Pricing | WhatsApp | AI Depth | Lead Capture | Sales Agent | Target |
|---|---|---|---|---|---|---|
| **Velora** | ₹1,299–₹7,999/mo | Yes (native) | RAG + Sales Agent | Yes + CRM | Yes | SMB |
| Intercom | $74–$999/mo | Limited | Good | Yes | No | Mid-market |
| Tidio | $19–$749/mo | Yes | Basic | Yes | No | SMB |
| ManyChat | $15–$599/mo | Yes | Template-based | Basic | No | SMB/Creator |
| Freshdesk | $15–$79/mo | Add-on | Limited | Yes | No | SMB/Mid |
| Zendesk | $55–$115/mo | Add-on | Good | Yes | No | Mid-market |
| WATI | $99–$499/mo | Yes (core) | Basic | Basic | No | SMB |
| Respond.io | $79–$299/mo | Yes | Medium | Yes | No | Mid-market |

### 3.2 Velora's Competitive Differentiation

| Differentiator | Why It Matters |
|---|---|
| **WhatsApp-first AI sales agent** | Only product that actively sells — not just answers — via WhatsApp |
| **Affordable entry price (₹1,299)** | 5x cheaper than nearest comparable; lowers adoption barrier |
| **RAG-powered accuracy** | Responses grounded in business's own data — not generic AI |
| **Built-in CRM + lead scoring** | No need for separate CRM tool at early stage |
| **30-minute deployment** | Self-service; no technical skills required |
| **Intent classification** | Understands if user is browsing, price-checking, or ready to buy |

---

## 4. Market Requirements

### MR-001: WhatsApp Must Be a Native, First-Class Channel
**Rationale:** 70% of target customers say WhatsApp is their primary sales channel. A website-only chatbot would be rejected by this segment.  
**Requirement:** Full WhatsApp send/receive with AI automation via official Meta API must be available at ₹2,999/month tier.

### MR-002: The Product Must Demonstrate Sales Revenue Generation
**Rationale:** SMBs will not pay ₹2,999/month to "save time." They will pay to "make money." The value proposition must be revenue, not efficiency.  
**Requirement:** Sales agent must capture leads with contact info and contribute to demonstrable revenue events. Lead score and conversion tracking must be visible in dashboard.

### MR-003: Must Be Self-Service — No Sales Call Required
**Rationale:** Target customers are bootstrapped founders who will not book demos. Friction in signup = churn before first use.  
**Requirement:** End-to-end self-service from signup to first live conversation, with no human intervention required.

### MR-004: Pricing Must Beat WATI and ManyChat at the Entry Tier
**Rationale:** Primary alternatives for WhatsApp automation in emerging markets are WATI (₹2,999) and ManyChat (₹1,299 but limited). Velora must offer more value at the same or lower price.  
**Requirement:** Starter plan at ₹1,299/month with website chatbot + lead capture. Growth at ₹2,999/month including WhatsApp AI sales agent.

### MR-005: Product Must Be Operable in English
**Rationale:** English is the primary language of target tech-forward SMB founders in India, SE Asia, and Africa.  
**Requirement:** All UI, documentation, and support in English for v1. Multilingual bot responses (detect and respond in user's language) in v1.5.

### MR-006: Must Have a Clear Agency / Reseller Path
**Rationale:** Agencies are high-LTV customers who bring multiple clients. Early agency relationships can 10x customer acquisition rate.  
**Requirement:** Multi-workspace management and agency pricing tier documented and ready for outreach by Month 4.

---

## 5. Go-To-Market Strategy

### 5.1 Launch Channels

| Channel | Tactic | Target Outcome |
|---|---|---|
| Product Hunt | Launch day post | 500+ upvotes, 50 signups |
| Twitter/X | Founder build-in-public thread | Organic reach, community |
| IndieHackers | Milestone posts | Developer/founder audience |
| WhatsApp Business communities | Direct outreach to group admins | Niche B2B2C |
| YouTube / Loom demo | "Deploy AI chatbot in 5 min" demo video | SEO + conversion |
| Cold email to Instagram businesses | Tool-assisted outreach | 50 early beta users |

### 5.2 Pricing Strategy

- **7-day Growth trial** — default for all signups (no credit card for first 7 days)
- **Starter as retention tier** — when Growth trial ends, downgrade to Starter rather than full churn
- **Annual discount** — 20% off for annual commitment (live feature)
- **Agency pricing** — custom, negotiated; anchor at $199/month for 10 workspaces

### 5.3 Key Metrics to Track

| Metric | Target |
|---|---|
| Signup to activation rate | > 60% |
| Trial to paid conversion | > 25% |
| Monthly churn | < 5% |
| NPS | > 40 |
| CAC | < $30 |
| LTV | > ₹45,900 (~$550) |
| LTV:CAC ratio | > 10:1 |
