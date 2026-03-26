# Velora — Test Plan, Test Cases & Bug Reports

---

# Part A — Test Plan

## 1. Testing Strategy

| Test Type | Tool | When Run | Coverage Target |
|---|---|---|---|
| Unit tests | Vitest | On every commit | > 80% of service functions |
| Integration tests | Supertest + Vitest | On every PR | All API routes |
| E2E tests | Playwright | Pre-deploy to staging | Critical user paths |
| Load tests | k6 | Pre-MVP launch | 100 concurrent conversations |
| Security tests | Manual + OWASP ZAP | Pre-launch | RLS isolation, auth edge cases |
| Smoke tests | Playwright | Post-deploy | Core happy paths |

---

## 2. Test Environments

| Environment | URL | Reset Frequency | Data |
|---|---|---|---|
| Local | localhost:5000 | On demand | Seed data |
| Staging | staging.velora.app | Daily | Anonymized copy of prod schema |
| Production | api.velora.app | Never reset | Real data |

---

## 3. Critical Test Paths

1. Signup → verify → create workspace → deploy bot → receive first conversation
2. WhatsApp message → intent classification → strategy response → lead score update
3. Lead captured → CRM record created → human handoff triggered
4. Plan upgrade → usage limit changes immediately
5. RLS isolation — workspace A cannot read workspace B's data
6. Widget embeds on external site and sends/receives messages

---

# Part B — Test Cases

## TC-001: User Signup — Happy Path
**Priority:** Critical  
**Type:** Integration

| Step | Action | Expected Result |
|---|---|---|
| 1 | POST `/auth/signup` with valid email + password | `201` response, verification email sent |
| 2 | Click verification link from email | Session created, redirected to onboarding |
| 3 | Complete workspace creation | Workspace record created with unique slug |
| 4 | Choose Growth plan + enter card | Stripe subscription created, plan = growth |
| 5 | Dashboard loads | Onboarding checklist visible, 0/5 complete |

**Pass Criteria:** All steps complete without error within 5 minutes.

---

## TC-002: User Signup — Duplicate Email
**Priority:** High  
**Type:** Integration

| Step | Action | Expected Result |
|---|---|---|
| 1 | POST `/auth/signup` with email already in use | `409` response, error message: "Email already registered" |

---

## TC-003: Bot Message — RAG Response
**Priority:** Critical  
**Type:** Integration

**Preconditions:** Bot created, 1 PDF uploaded with status = ready

| Step | Action | Expected Result |
|---|---|---|
| 1 | POST `/api/message` with question matching KB content | `200` response, reply contains relevant info from KB |
| 2 | Check response time | < 3 seconds |
| 3 | POST `/api/message` with unrelated question | `200` response, fallback message returned, no hallucination |

---

## TC-004: WhatsApp Intent Classification
**Priority:** Critical  
**Type:** Unit

| Input Message | Expected Intent | Expected Stage Transition |
|---|---|---|
| "Hello!" | greeting | → awareness |
| "What products do you sell?" | product_inquiry | → interest |
| "How much does it cost?" | price_check | → consideration |
| "Is it cheaper than Intercom?" | objection | stay at consideration |
| "I want to buy the Growth plan now" | ready_to_buy | → intent |
| "I need help with my account" | support | no stage change |
| "What's the weather today?" | off_topic | no stage change |

---

## TC-005: Lead Scoring
**Priority:** High  
**Type:** Unit

| Scenario | Signals | Expected Score Range |
|---|---|---|
| Sent 1 message, no contact info | none | 0–10 |
| Asked price, gave name | price_check + name | 25–35 |
| Gave email + phone + asked to buy | contact + ready_to_buy | 70–100 |
| Score ≥ 80 | high intent signals | Handoff alert fired |

---

## TC-006: RLS Data Isolation
**Priority:** Critical  
**Type:** Security / Integration

**Preconditions:** Two workspaces (A and B) each with 5 leads

| Step | Action | Expected Result |
|---|---|---|
| 1 | Login as workspace A admin | JWT token issued with workspace A ID |
| 2 | GET `/leads` | Returns only workspace A's 5 leads |
| 3 | Attempt GET `/leads?workspace_id=<workspace_B_id>` | Still returns only workspace A's leads (param ignored) |
| 4 | Directly query Supabase as workspace A user | RLS policy blocks workspace B rows at DB level |

**Pass Criteria:** Zero workspace B records returned under any condition.

---

## TC-007: Conversation Limit Enforcement
**Priority:** High  
**Type:** Integration

**Preconditions:** Workspace on Starter plan (500 conversations/month), counter at 499

| Step | Action | Expected Result |
|---|---|---|
| 1 | POST `/api/message` | `200` — 500th conversation counted |
| 2 | POST `/api/message` again | Bot returns "service limit reached" message |
| 3 | Check dashboard | Usage bar shows 100%, upgrade prompt shown |
| 4 | Admin receives notification | Email notification for limit reached |

---

## TC-008: WhatsApp Opt-Out
**Priority:** High  
**Type:** Integration

| Step | Action | Expected Result |
|---|---|---|
| 1 | Customer sends "STOP" on WhatsApp | Bot replies with opt-out confirmation message |
| 2 | Check contacts table | `opted_out = true`, `opted_out_at` set |
| 3 | Customer sends another message | Bot does NOT reply |
| 4 | Check lead record | Tagged with "opted-out" |

---

## TC-009: Widget Performance
**Priority:** High  
**Type:** Performance

| Metric | Target | Tool |
|---|---|---|
| Widget JS bundle size | < 50KB gzipped | webpack-bundle-analyzer |
| Widget load time (cold) | < 2s on 3G | Lighthouse |
| First message response | < 3s | Browser DevTools network tab |
| Widget on mobile | No layout overflow | Chrome DevTools mobile emulator |

---

## TC-010: Human Takeover Flow
**Priority:** High  
**Type:** E2E (Playwright)

| Step | Action | Expected Result |
|---|---|---|
| 1 | Active conversation visible in Inbox | Conversation listed with AI status |
| 2 | Click "Take Over" | conversation.status = handed_off, AI suspended |
| 3 | Type manual reply in Inbox | Message sent, role = "member" not "assistant" |
| 4 | Click "Hand Back to AI" | conversation.status = active, AI resumes |
| 5 | Customer sends next message | AI responds normally with full history |

---

## TC-011: Stripe Plan Upgrade
**Priority:** High  
**Type:** Integration

| Step | Action | Expected Result |
|---|---|---|
| 1 | Workspace on Starter plan | Plan = starter, WhatsApp tab shows upgrade prompt |
| 2 | Click "Upgrade to Growth" | Stripe prorated charge calculated |
| 3 | Confirm upgrade | Plan = growth immediately, WhatsApp tab unlocked |
| 4 | Check invoice | Prorated amount shown in invoice history |

---

# Part C — Bug Report Template

## BUG-XXXX: [Short Title]

| Field | Value |
|---|---|
| **ID** | BUG-0001 |
| **Date** | 2025-XX-XX |
| **Reporter** | [Name] |
| **Severity** | Critical / High / Medium / Low |
| **Priority** | P1 / P2 / P3 / P4 |
| **Status** | Open / In Progress / Fixed / Closed / Won't Fix |
| **Assignee** | [Name] |
| **Environment** | Local / Staging / Production |
| **Version** | v1.0.0 |

### Description
Brief description of the bug.

### Steps to Reproduce
1. Step one
2. Step two
3. Step three

### Expected Behavior
What should happen.

### Actual Behavior
What actually happens.

### Screenshots / Logs
```
Paste relevant console output or error logs here
```

### Root Cause (filled by dev)
Identified cause of the bug.

### Fix Applied
Description of the code change or config fix.

### Verification Steps
Steps to confirm the bug is resolved.

---

## Severity Classification

| Severity | Definition | SLA |
|---|---|---|
| **Critical** | System down, data loss, security breach, billing broken | Fix within 4 hours |
| **High** | Core feature broken for all users (chat, WhatsApp, leads) | Fix within 24 hours |
| **Medium** | Feature degraded, workaround exists | Fix within 3 days |
| **Low** | Minor UI issue, typo, cosmetic bug | Fix in next sprint |

---

## Sample Bug Reports

### BUG-0001: `/api/message` Returns 500 When Knowledge Base Is Empty

| Field | Value |
|---|---|
| **Severity** | High |
| **Status** | Fixed |
| **Environment** | Staging |

**Steps to Reproduce:**
1. Create a new bot with no knowledge base documents
2. POST `/api/message` with any message

**Expected:** Bot returns fallback message  
**Actual:** 500 Internal Server Error — `Cannot read property 'map' of undefined`

**Root Cause:** `knowledge` was `null` when no KB entries exist; `.map()` called on null  
**Fix:** Added null guard `const knowledge = data ?? []` before mapping

---

### BUG-0002: Lead Score Not Updating After Phone Number Provided

| Field | Value |
|---|---|
| **Severity** | Medium |
| **Status** | Open |
| **Environment** | Local |

**Steps to Reproduce:**
1. Start WhatsApp conversation
2. Sales agent asks for phone number
3. Customer provides phone number
4. Check lead.score in Supabase

**Expected:** Score increases by +20  
**Actual:** Score remains unchanged

**Root Cause:** TBD — `updateLeadScore()` may not be recognizing phone regex match in signals  
**Fix:** Under investigation
