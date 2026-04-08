# Phase 10: Production Hardening & Sales Automation (PRD)

| Phase | Title | Theme | Status |
|---|---|---|---|
| **Phase 10** | Production Hardening & Sales Automation | Sales-Ready Infrastructure & Automation Engine | Active 🚀 |

---

## 🏗️ 1. Executive Summary
Phase 10 represents the final transition from a "High-Fidelity Prototype" to a "Production-Ready SaaS". The objective is to harden the existing real-time infrastructure, implement a robust **Sales Automation Engine**, and ensure the platform is secure, scalable, and ready for high-volume enterprise usage.

---

## 🛠️ 2. Tech Stack & Infrastructure
The Phase 10 architecture leverages the existing "Velora Stack" but introduces heavy-duty processing layers:

- **Backend**: Node.js 20 + Express 5 (Modular Tier).
- **Automation Logic**: **BullMQ + Redis** (Reliable job queuing for webhooks and alerts).
- **Database**: **Supabase (PostgreSQL)** with advanced RLS (Row Level Security) and real-time CDC.
- **Rules Engine**: JSON-based logic engine for evaluating lead conditions.
- **Integrations**: 
  - **Slack SDK**: For real-time channel notifications.
  - **Resend/SendGrid**: For transactional email automation.
  - **Zapier Webhooks**: For 5000+ external app connections.
- **Security**: **Upstash Redis** (Per-tenant rate limiting) + **Helmet.js** (Header security).

---

## 🎯 3. Core Features & Functional Requirements

### 3.1 Advanced Automation Engine (The "Sales Agent" Expansion)
The engine will allow users to define "If-This-Then-That" logic for their AI agents.

- **Triggers**:
  - `onLeadScoreIncreased`: Triggered when AI agent updates a lead's score (e.g., > 80).
  - `onSalesStageUpdated`: Triggered when a lead moves from "Inquiry" to "Qualified".
  - `onNewMessage`: Triggered during specific keywords (e.g., "urgent", "pricing").
- **Evaluator**:
  - A middleware that checks lead metadata against workspace-defined rules.
- **Actions**:
  - **Slack Alert**: Post a rich block-message to a specific team channel.
  - **Email Notification**: Send an executive summary of the lead to the workspace admin.
  - **Webhook POST**: Send raw JSON to a user-provided URL (Zapier/Make/Custom).

### 3.2 Advanced CRM & Lead Pipeline (UI/UX)
Transform the flat leads table into a high-density sales dashboard.

- **Visual Pipeline**: A Kanban-style view of leads sorted by "Sales Stage".
- **Interaction Timeline**: A vertically-scrolled activity feed for each lead, showing:
  - AI messages vs. Assistant messages.
  - Changes in lead score over time.
  - Automated triggers that were fired.
- **Bulk Operations**: Exporting filtered lead lists to CSV/Excel for manual marketing.

### 3.3 Security Hardening & Zero-Knowledge Isolation
- **RLS Policy Audit**: Final verification of all 15+ tables to ensure `workspace_id` is applied to every read/write.
- **Audit Logs**: A new table `audit_logs` tracking sensitive actions (e.g., API key rotation, deletion of knowledge).
- **Encrypted Secrets**: Moving all customer API keys (e.g., Meta/Stripe) into a vault/encrypted column pattern.

---

## 🚀 4. Implementation Roadmap (Step-by-Step)

### Step 1: Automation Engine Foundation (Backend)
- Create `rules` and `automation_logs` tables in Supabase.
- Implement the `EvaluationService` to parse JSON rules (e.g., `{"field": "score", "operator": "gte", "value": 80}`).
- Set up **BullMQ Action Worker** to handle outgoing Slack/Email messages asynchronously.

### Step 2: Handoff & Notification Integrations
- Build `POST /api/integrations/slack` to store Slack Webhook URLs securely.
- Connect the AI Lead Scoring output to the Automation Trigger.
- **Success Case**: If a bot scores a lead 90, a Slack message appears instantly in the user's "Sales" channel.

### Step 3: Executive Analytics Hub
- Expand `GET /api/dashboard/stats` to include:
  - **Funnel Conversion Rate**: Inquiry -> Qualified -> Customer.
  - **Bot Performance**: Resolution rate per source (WhatsApp vs Web).
  - **Intent Heatmap**: Visualizing common user questions over time.

### Step 4: System Performance Tuning
- Implement **Redis Caching** for frequently accessed knowledge chunks (RAG speed optimization).
- Tune Postgres indexes (`pgvector`) for faster similarity searches as the knowledge base grows to 10,000+ items.

---

## ✅ 5. Success Criteria
1. **End-to-End Automation**: A user can create a rule in the UI and receive a Slack alert for a high-intent lead without manual intervention.
2. **Sub-2s Responses**: Even with complex automation, the AI response time remains under 2 seconds.
3. **Data Integrity**: Zero cross-tenant data leaks verified by manual RLS testing.
4. **Scalability**: The system can handle 10,000 concurrent conversations per workspace.

---

## 📉 6. Future Scale (Phase 11+)
- **Auto-Booking**: AI agents directly scheduling Zoom/Google Meet calls.
- **Voice AI Agent**: Integrated inbound phone handling.
- **White-Labeling**: Agency tier with custom domains and branding.
