# Velora — Functional Requirements Document (FRD)

| Version | 1.0 | Status | Draft |
|---|---|---|---|

---

## 1. System Functions

### 1.1 Authentication & Session Management

| Ref | Function | Input | Output | Rules |
|---|---|---|---|---|
| F-001 | User Signup | email, password OR Google OAuth token | User record + workspace scaffold + verification email | Email must be unique; password min 8 chars |
| F-002 | Email Verification | verification token | Session created, redirect to onboarding | Token expires in 24h |
| F-003 | User Login | email + password OR OAuth | JWT access token + refresh token | Account locked after 5 failed attempts |
| F-004 | Token Refresh | refresh token | New access token | Refresh tokens rotate on each use |
| F-005 | Logout | access token | Session invalidated | Refresh token revoked in Supabase |
| F-006 | Password Reset | email | Reset link sent | Link expires in 1h |
| F-007 | MFA Status | access token | Enabled factors list | GET `/api/v1/auth/mfa/status`; challenge verify via `/api/v1/auth/mfa/challenge/verify`; disable via `/api/v1/auth/mfa/disable` requires recent challenge |
| F-008 | MFA Enroll (TOTP) | access token | QR code + secret | POST `/api/v1/auth/mfa/enroll/start`, then `/enroll/verify` |
| F-009 | MFA Enroll (SMS) | access token + E.164 phone | OTP sent, then verified | POST `/api/v1/auth/mfa/sms/enroll`, then `/sms/verify` |

### 1.2 Workspace Management

| Ref | Function | Input | Output | Rules |
|---|---|---|---|---|
| F-010 | Create Workspace | name, plan | Workspace record + slug | Slug must be URL-safe, globally unique |
| F-011 | Get Workspace | workspace_id (from token) | Workspace details + plan + usage | Only accessible to workspace members |
| F-012 | Update Workspace Settings | name, timezone, notification prefs | Updated workspace record | Admin role required |
| F-013 | Delete Workspace | workspace_id + confirmation text | Workspace soft-deleted | Data retained 30 days; Admin only |
| F-014 | Update Workspace Feature Flags | concierge_enabled, self_serve_enabled | Updated feature flags | Admin only; controls self-serve onboarding |
| F-015 | List Workspace Members | workspace_id | Member list with roles | Admin only |
| F-016 | Invite Member | email, role | Member invite created | Admin only |
| F-017 | Update Member Role | member_id, role | Member role updated | Admin only |
| F-018 | Remove Member | member_id | Member removed | Admin only |
| F-019 | Manage Invite Links | role, expires_in_days, max_uses | Invite link created/revoked | Admin only; multi-use links supported |

### 1.3 Bot Management

| Ref | Function | Input | Output | Rules |
|---|---|---|---|---|
| F-020 | Create Bot | name, persona_prompt, fallback_message | Bot record | Max bots enforced per plan |
| F-021 | Update Bot Config | bot_id, any config field | Updated bot record | Admin or Member |
| F-022 | Toggle Bot Active | bot_id, is_active | Updated status | Inactive bots do not respond |
| F-023 | Get Bot Widget Config | bot_id | Widget JS configuration object | Public endpoint — scoped by bot API key |
| F-024 | Update Bot Guardrails | bot_id, guardrails {never, always, escalate_topics} | Updated bot record | Used by AI guardrails in pipeline |

### 1.4 Knowledge Base

| Ref | Function | Input | Output | Rules |
|---|---|---|---|---|
| F-030 | Upload Document | file (PDF/DOCX/TXT/CSV/MD), bot_id | Document record with status = pending | Max 10MB; self-serve required; plan doc limit enforced |
| F-031 | Ingest URL | url, bot_id, title? | URL ingestion queued | URL must be valid; self-serve required; best-effort scrape |
| F-032 | Add FAQ Entry | question, answer, bot_id | KB document record | Max 500 chars question; 2000 chars answer |
| F-033 | Upload Raw Text | title, content, bot_id | KB document record queued | Content 10-100000 chars; duplicate detection enabled |
| F-034 | Process Document | document_id (internal, triggered async) | Chunks + embeddings stored | Auto-triggered on upload |
| F-035 | Delete Document | document_id | Document + chunks + embeddings removed | Confirmation required in UI |
| F-036 | List KB Documents | bot_id | Paginated list with status | Members can view; Admin can delete |

### 1.5 Conversation & Messaging

| Ref | Function | Input | Output | Rules |
|---|---|---|---|---|
| F-040 | Receive Chat Message | message, bot_id, conversation_id?, conversation_history? | AI reply payload | Dashboard uses `/api/message` (JWT); stores messages when `conversation_id` provided |
| F-041 | Widget Chat (Public) | message, visitor_id, conversation_history | AI reply payload | `/api/widget/chat` via bot API key; stateless; client sends last 10 messages |
| F-042 | Intent Classification | message text | JSON: `{intent, confidence, signals}` | Called internally before LLM generation |
| F-043 | RAG Retrieval | query text, bot_id | Top-5 relevant chunks | Scoped to bot_id; HNSW similarity search |
| F-044 | LLM Generation | messages array | Reply string | Includes system prompt + context + history |
| F-045 | Persist Conversation | visitor_id, bot_id, channel | Conversation record | Created for WhatsApp/Instagram webhooks and `/api/widget/message` (Scale plan API access) |
| F-046 | Store Message | conversation_id, role, content | Message record | Stored for persisted flows; assistant messages include `confidence_tier` + `top_similarity` |
| F-047 | Human Takeover / Resume AI | conversation_id, status | Status = handed_off or active | `PATCH /api/conversations/:id` |
| F-048 | Verify Widget Installation | url, bot_key? | installed flag + checks | Admin/member; `/api/widget/verify-installation` |
| F-049 | Resolve Visitor Identity (Widget) | bot_key | visitor_id | Stored in localStorage key `velora_visitor_<botKeyPrefix>`; generated client-side |

### 1.6 WhatsApp AI Sales Agent

| Ref | Function | Input | Output | Rules |
|---|---|---|---|---|
| F-050 | Receive WhatsApp Webhook | Meta webhook payload | Accepted and queued | Verify webhook token on GET; verify `X-Hub-Signature-256` on POST |
| F-051 | Route to Workspace | phone_number_id | workspace_id + bot_id | Lookup integrations table |
| F-052 | Classify Sales Intent | message text | `{intent: "price_check", stage: "consideration", confidence: 0.87}` | 7 intent classes |
| F-053 | Select Sales Strategy | intent + current stage | Strategy prompt string | Strategy map lookup |
| F-054 | Update Sales Stage | conversation_id, new_stage | Updated conversation record | Stage can only progress forward |
| F-055 | Score Lead | conversation_id, intent_signals | Updated lead.score (1–100) | Scoring rubric applied |
| F-056 | Trigger Handoff Alert | lead_id, score | Notification sent (Slack + email) | Fires when score ≥ 80; Slack requires connected integration |
| F-057 | Send WhatsApp Reply | phone_number, message_text | Meta API 200 response | Respects 24h window |
| F-058 | Handle Opt-Out | STOP/UNSUBSCRIBE keyword | Lead marked opted_out; messaging halted | Keyword match is exact (case-insensitive) |

### 1.7 CRM

| Ref | Function | Input | Output | Rules |
|---|---|---|---|---|
| F-060 | Create Lead (System) | conversation context | Lead record | Auto-created by AI pipeline or webhooks; Growth+ only |
| F-061 | Update Lead | lead_id, fields | Updated lead record | PATCH `/api/leads/:id`; Growth+ only |
| F-062 | Update Lead Tags | lead_id, tags[] | Updated lead.tags | Max 20 tags per lead |
| F-063 | Get Lead Details | lead_id | Lead + conversations + notes | GET `/api/leads/:id`; Growth+ only |
| F-064 | List Leads | workspace_id, filters, pagination | Paginated lead array | Filter: status, channel, search; Growth+ only |
| F-065 | Export Leads | workspace_id, filters | CSV file download | GET `/api/leads/export`; Growth+ only |
| F-066 | Search Leads | query string | Matching lead array | ILIKE on name/email/phone in list + export |
| F-067 | Lead Pipeline Summary | workspace_id | Counts by status | GET `/api/leads/pipeline`; cached |

### 1.8 Billing

| Ref | Function | Input | Output | Rules |
|-----|----------|-------|--------|-------|
| F-070 | Create Razorpay Order | plan, billing_cycle (monthly/annual) | Razorpay order_id + amount | Amount in paise (INR × 100); admin only |
| F-071 | Verify Payment | razorpay_order_id, payment_id, signature | Plan activated | HMAC-SHA256 signature check required |
| F-072 | Billing Webhook Handler | Razorpay event payload | Workspace plan updated or failure logged | Handles `payment.captured` + `payment.failed`; signature verified |

### 1.9 Monthly AI Reports

| Ref | Function | Input | Output | Rules |
|-----|----------|-------|--------|-------|
| F-080 | Generate Monthly Report | workspace_id, month_key?, force? | Report record queued/completed | Queued job; Growth+ only; model: Growth = GPT-4o-mini, Scale = Claude 3.5 Sonnet |
| F-081 | Deliver Report Email | report_id | Email sent to workspace admins | Resend email uses report JSON summary; sent if admin emails exist |
| F-082 | Get Report History | workspace_id | List of past reports with download links | `/api/reports/monthly` list + `/pdf` download |

#### 1.9.1 Report Content & Format

- **Sections**: Executive summary, KPI snapshot, channel split, top intents, wins, risks, recommended actions, cost watchouts
- **Input Metrics**: Conversation counts, resolution rate, lead totals, hot leads, conversion rate, avg response seconds, automation success rate, channel split, top intents
- **Output Format**: JSON summary (`report_json`) + Markdown (`report_markdown`); PDF generated from metrics + analytics snapshot

**Prompt Template (used for GPT-4o-mini / Claude Sonnet 3.5)**

```
SYSTEM: You are a B2B revenue operations analyst. Return strict JSON only with keys executive_summary, wins, risks, recommended_actions, cost_watchouts.
USER: Workspace: {workspace_name}
Month: {YYYY-MM}
Metrics JSON: {metrics_json}
Requirements: Use concise bullet lists. Do not invent data; only summarize provided metrics.
```

### 1.10 Instagram AI Sales Agent

| Ref | Function | Input | Output | Rules |
|---|---|---|---|---|
| F-083 | Receive Instagram Webhook | Meta webhook payload | Accepted and queued | Verify webhook token on GET; verify `X-Hub-Signature-256` on POST |
| F-084 | Route to Workspace (IG) | instagram_business_account_id | workspace_id + bot_id | Lookup integrations table |
| F-085 | Classify Sales Intent (IG) | message text | `{intent: "price_check", stage: "consideration", confidence: 0.87}` | Same 7 intent classes as WhatsApp |
| F-086 | Select Sales Strategy (IG) | intent + current stage | Strategy prompt string | Strategy map lookup |
| F-087 | Update Sales Stage (IG) | conversation_id, new_stage | Updated conversation record | Stage can only progress forward |
| F-088 | Score Lead (IG) | conversation_id, intent_signals | Updated lead.score (1-100) | Scoring rubric applied |
| F-089 | Trigger Handoff Alert (IG) | lead_id, score | Notification sent (in-app + email) | Fires when score >= 80 |
| F-090 | Send Instagram Reply | ig_user_id, message_text | Graph API 200 response | Respects 24h window; use allowed message tags beyond 24h |

### 1.11 Audit Log

| Ref | Function | Input | Output | Rules |
|-----|----------|-------|--------|-------|
| F-092 | Log Audit Event | actor_id, workspace_id, action, resource, metadata | Audit record | Automatic — called by all mutating routes |
| F-093 | Query Audit Log | workspace_id, filters | Paginated audit events | Admin only; 90-day retention |

### 1.12 Analytics & KPI Reporting

| Ref | Function | Input | Output | Rules |
|-----|----------|-------|--------|-------|
| F-094 | Get Dashboard Stats | workspace_id, range_days? | KPI summary + channels + intent breakdown | GET `/api/dashboard/stats`; defaults to current month |
| F-095 | Get Funnel Analytics | workspace_id, range_days? | Funnel stages + conversions | GET `/api/dashboard/funnel` |
| F-096 | Get AI Confidence | period (7d/30d/90d) | Deflection rate + tier breakdown | GET `/api/dashboard/ai-confidence` |
| F-097 | Get Timeseries Metrics | metric, range_days | Series of `{date, label, value}` | GET `/api/dashboard/timeseries`; metrics: conversations, leads, qualified_leads, converted_leads, hot_leads |
| F-098 | Get Retry Health Snapshot | limit | Failed jobs + DLQ snapshot | GET `/api/dashboard/retry-health`; cached |
| F-099 | Get LLM Usage Summary | range_days | Token usage + cost summary | GET `/api/dashboard/llm-usage` |

#### 1.12.1 KPI Definitions

| Metric | Definition | Date Field |
|---|---|---|
| Conversations | Count of conversations in window | conversations.started_at |
| Open Conversations | conversations.status = active | conversations.status |
| Resolved Conversations | conversations.status = resolved | conversations.status |
| Leads | Count of leads created | leads.created_at |
| Hot Leads | leads.score >= 70 | leads.created_at |
| Converted Leads | leads.status = converted | leads.created_at |
| Resolution Rate | resolved_conversations / total_conversations | conversations.started_at |
| Avg Response Time | Avg seconds between user -> assistant reply (recent sample) | messages.created_at |
| Deflection Rate | From `/api/dashboard/ai-confidence` (HIGH+MEDIUM tiers) | messages.created_at |

**Range Rules**: `range_days` defaults to current month window if omitted; accepts 1-365 days. AI confidence period uses `7d`, `30d`, or `90d`.

### 1.13 Automation & Notifications

| Ref | Function | Input | Output | Rules |
|-----|----------|-------|--------|-------|
| F-100 | Create Automation Rule | bot_id, trigger_type, condition, action_type, action_config, workflow_graph? | Rule record | Growth+ only; triggers: onLeadScoreIncreased, onSalesStageUpdated, onNewMessage |
| F-101 | Update Automation Rule | rule_id, fields | Updated rule | Growth+ only |
| F-102 | Toggle Automation Rule | rule_id | Rule active/inactive | PATCH `/api/automation/rules/:id/toggle` |
| F-103 | Delete Automation Rule | rule_id | Rule removed | Growth+ only |
| F-104 | List Automation Rules | filters | Rules list + pagination | GET `/api/automation/rules` |
| F-105 | View Automation Logs | filters | Execution logs | GET `/api/automation/logs` |
| F-106 | Automation Stats | workspace_id | Run + success summary | GET `/api/automation/stats` |
| F-107 | Automation Actions | Slack/email/webhook configs | Action executed | Webhook action requires Scale plan; runs via BullMQ |

---

## 2. Non-Functional Requirements

| ID | Category | Requirement |
|---|---|---|
| NF-001 | Performance | `/api/message` p95 response < 3 seconds |
| NF-002 | Performance | Dashboard page load < 2 seconds (LCP) |
| NF-003 | Availability | 99.9% monthly uptime |
| NF-004 | Scalability | Support 10,000 concurrent conversations |
| NF-005 | Security | All tables protected by Supabase RLS |
| NF-006 | Security | No raw PII in server logs |
| NF-007 | Compliance | GDPR data deletion within 30 days of request |
| NF-008 | Reliability | WhatsApp webhook processing: at-least-once delivery |
| NF-009 | Security | Credentials encrypted at rest using AES-256-GCM with per-entry random IV |
| NF-010 | Security | All webhook signatures verified via HMAC-SHA256 before processing |
| NF-011 | Reliability | Failed webhook jobs stored in DLQ (BullMQ), never silently dropped |
| NF-012 | Security | Prompt injection detection active on all user-facing AI inputs |
