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

### 1.2 Workspace Management

| Ref | Function | Input | Output | Rules |
|---|---|---|---|---|
| F-010 | Create Workspace | name, plan | Workspace record + slug | Slug must be URL-safe, globally unique |
| F-011 | Get Workspace | workspace_id (from token) | Workspace details + plan + usage | Only accessible to workspace members |
| F-012 | Update Workspace Settings | name, timezone, notification prefs | Updated workspace record | Admin role required |
| F-013 | Delete Workspace | workspace_id + confirmation text | Workspace soft-deleted | Data retained 30 days; Admin only |

### 1.3 Bot Management

| Ref | Function | Input | Output | Rules |
|---|---|---|---|---|
| F-020 | Create Bot | name, persona_prompt, fallback_message | Bot record | Max bots enforced per plan |
| F-021 | Update Bot Config | bot_id, any config field | Updated bot record | Admin or Member |
| F-022 | Toggle Bot Active | bot_id, is_active | Updated status | Inactive bots do not respond |
| F-023 | Get Bot Widget Config | bot_id | Widget JS configuration object | Public endpoint — scoped by bot API key |

### 1.4 Knowledge Base

| Ref | Function | Input | Output | Rules |
|---|---|---|---|---|
| F-030 | Upload Document | file (PDF/DOCX/TXT/CSV), bot_id | Document record with status = processing | Max 25MB; plan doc limit enforced |
| F-031 | Ingest URL | url, bot_id | Crawl job queued | Max 100 pages per URL |
| F-032 | Add FAQ Entry | question, answer, bot_id | KB document record | Max 500 chars question; 2000 chars answer |
| F-033 | Process Document | document_id (internal, triggered async) | Chunks + embeddings stored | Auto-triggered on upload |
| F-034 | Delete Document | document_id | Document + chunks + embeddings removed | Confirmation required in UI |
| F-035 | List KB Documents | bot_id | Paginated list with status | Members can view; Admin can delete |

### 1.5 Conversation & Messaging

| Ref | Function | Input | Output | Rules |
|---|---|---|---|---|
| F-040 | Receive Chat Message | message, bot_id, visitor_id, channel, conversation_history | AI reply string | Core endpoint — see `/api/message` |
| F-041 | Intent Classification | message text | JSON: `{intent, confidence, signals}` | Called internally before LLM generation |
| F-042 | RAG Retrieval | query text, bot_id | Top-5 relevant chunks | Scoped to bot_id; HNSW similarity search |
| F-043 | LLM Generation | messages array | Reply string | Includes system prompt + context + history |
| F-044 | Store Conversation | visitor_id, bot_id, channel | Conversation record | Created on first message if not exists |
| F-045 | Store Message | conversation_id, role, content | Message record | Both user and assistant messages stored |
| F-046 | Human Takeover | conversation_id | Status = handed_off; AI suspended | One-click from Inbox; admin or member |
| F-047 | Resume AI | conversation_id | Status = active; AI resumes | One-click from Inbox |

### 1.6 WhatsApp AI Sales Agent

| Ref | Function | Input | Output | Rules |
|---|---|---|---|---|
| F-050 | Receive WhatsApp Webhook | Meta webhook payload | Processed and routed | Verify webhook token on GET |
| F-051 | Route to Workspace | phone_number_id | workspace_id + bot_id | Lookup integrations table |
| F-052 | Classify Sales Intent | message text | `{intent: "price_check", stage: "consideration", confidence: 0.87}` | 7 intent classes |
| F-053 | Select Sales Strategy | intent + current stage | Strategy prompt string | Strategy map lookup |
| F-054 | Update Sales Stage | conversation_id, new_stage | Updated conversation record | Stage can only progress forward |
| F-055 | Score Lead | conversation_id, intent_signals | Updated lead.score (1–100) | Scoring rubric applied |
| F-056 | Trigger Handoff Alert | lead_id, score | Notification sent (in-app + email) | Fires when score ≥ 80 |
| F-057 | Send WhatsApp Reply | phone_number, message_text | Meta API 200 response | Respects 24h window |
| F-058 | Handle Opt-Out | STOP/UNSUBSCRIBE keyword | Opt-out recorded; messaging halted | Stored in contacts.opted_out = true |

### 1.7 CRM

| Ref | Function | Input | Output | Rules |
|---|---|---|---|---|
| F-060 | Create Lead | visitor data, conversation_id, bot_id | Lead record | Dedup by email (primary) or phone (secondary) |
| F-061 | Update Lead Status | lead_id, new_status | Updated lead record | Valid statuses enforced by enum |
| F-062 | Add Lead Tag | lead_id, tag string | Updated lead.tags | Max 20 tags per lead |
| F-063 | Add Note | lead_id, note_content, author_id | Note record | Rich text, timestamped |
| F-064 | List Leads | workspace_id, filters, pagination | Paginated lead array | Filter: status, tag, date, channel |
| F-065 | Export Leads | workspace_id, filters | CSV file download | All visible fields included |
| F-066 | Search Leads | query string, workspace_id | Matching lead array | Full-text on name, email, phone |

### 1.8 Billing

| Ref | Function | Input | Output | Rules |
|-----|----------|-------|--------|-------|
| F-070 | Create Razorpay Order | plan, billing_cycle (monthly/annual) | Razorpay order_id + amount | Amount in paise (INR × 100) |
| F-071 | Verify Payment | razorpay_order_id, payment_id, signature | HMAC verified → subscription activated | rawBody HMAC-SHA256 check required |
| F-072 | Upgrade Plan | new_plan | New Razorpay order created, plan unlocked on payment | Admin only |
| F-073 | Cancel Subscription | workspace_id | Cancellation scheduled at period end | Data retained 30 days |
| F-074 | Handle Overage | workspace_id, overage_count | End-of-month Razorpay order for excess messages | Growth: ₹5/100, Scale: ₹4/100 |
| F-075 | Get Billing Status | workspace_id | Current plan, usage, renewal date, overage estimate | Admin only |

### 1.9 Monthly AI Reports

| Ref | Function | Input | Output | Rules |
|-----|----------|-------|--------|-------|
| F-080 | Generate Monthly Report | workspace_id, month | AI-generated report object | Runs on 1st of each month via cron |
| F-081 | Deliver Report Email | report_id | Email sent to workspace admins | Growth: GPT-4o-mini report; Scale: Claude Sonnet 3.5 executive report |
| F-082 | Get Report History | workspace_id | List of past reports with download links | Last 12 months retained |

### 1.10 Audit Log

| Ref | Function | Input | Output | Rules |
|-----|----------|-------|--------|-------|
| F-090 | Log Audit Event | actor_id, workspace_id, action, resource, metadata | Audit record | Automatic — called by all mutating routes |
| F-091 | Query Audit Log | workspace_id, filters | Paginated audit events | Admin only; 90-day retention |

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
