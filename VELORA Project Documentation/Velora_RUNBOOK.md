# Velora — Runbook & Playbook

---

# Part A — Runbook (Operational Procedures)

A runbook documents how to operate the Velora platform — deployments, maintenance, monitoring, and recovery procedures.

---

## 1. Environment Reference

| Environment | Backend URL | Frontend URL | Supabase Project |
|---|---|---|---|
| Local | localhost:5000 | localhost:5173 | local via Docker |
| Staging | staging-api.velora.app | staging.velora.app | velora-staging |
| Production | api.velora.app | velora.app | velora-prod |

---

## 2. Deployment Procedures

### 2.1 Standard Deploy (Auto via CI/CD)

All merges to `main` trigger automatic deployment.

```
1. Developer opens PR from feature branch
2. GitHub Actions runs: lint → unit tests → integration tests → build
3. PR reviewed and approved
4. Merge to main
5. GitHub Actions CD runs:
   - Backend: docker build → deploy to Oracle Cloud VM
   - Frontend: vercel build → deploy to Vercel edge
6. Smoke tests run automatically (Playwright)
7. Monitor Sentry + Betterstack for 15 minutes post-deploy
```

### 2.2 Manual Backend Deploy (Oracle Cloud)

```bash
# SSH to Oracle VM
ssh <oracle-user>@<oracle-vm-public-ip>

# Deploy latest backend
cd /opt/velora
git pull origin main
docker compose up -d --build

# Check backend logs
docker compose logs -f backend
```

### 2.3 Manual Frontend Deploy (Vercel)

```bash
# Install Vercel CLI
npm install -g vercel

cd client/

# Deploy to preview
vercel

# Deploy to production
vercel --prod
```

### 2.4 Database Migrations

```bash
# Apply migrations to local
supabase db push

# Apply to staging
supabase db push --db-url $STAGING_DATABASE_URL

# Apply to production (requires approval)
# 1. Test migration on staging first
# 2. Take DB snapshot in Supabase dashboard
# 3. Apply migration
supabase db push --db-url $PROD_DATABASE_URL
# 4. Verify migration in Supabase Table Editor
```

---

## 3. Environment Variables

### Backend Required Variables

```bash
# .env.example

# Server
NODE_ENV=production
PORT=5000
ALLOWED_ORIGIN=https://velora.app

# Supabase
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJxxxx
SUPABASE_SERVICE_ROLE_KEY=eyJxxxx  # Server-side only, never exposed to client

# AI
OPENROUTER_API_KEY=sk-or-v1-xxxxx

# WhatsApp
META_WEBHOOK_VERIFY_TOKEN=your-random-secret-string
META_APP_SECRET=from-meta-developer-dashboard

# Stripe
STRIPE_SECRET_KEY=sk_live_xxxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxxx

# Redis
REDIS_URL=rediss://xxxxx.upstash.io:6380

# Email
RESEND_API_KEY=re_xxxxx
```

### Frontend Required Variables

```bash
# client/.env.production

VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJxxxx
VITE_API_BASE_URL=https://api.velora.app/api/v1
```

---

## 4. Health Checks

### 4.1 System Health Check

```bash
# Backend health
curl https://api.velora.app/
# Expected: { "status": "ok", "service": "Velora Support Bot API" }

# Check Supabase
# Supabase dashboard → Project → Health

# Check Redis
redis-cli -u $REDIS_URL ping
# Expected: PONG

# Check WhatsApp webhook
curl -X GET "https://api.velora.app/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=$META_WEBHOOK_VERIFY_TOKEN&hub.challenge=test"
# Expected: "test"
```

### 4.2 Monitoring Alerts

| Alert | Threshold | Action |
|---|---|---|
| API response time > 5s | p95 over 5 min | Check OpenRouter status; check DB query times |
| Error rate > 5% | Over 5 min | Check Sentry errors; roll back if recent deploy |
| Uptime < 99% | Any outage | Follow incident procedure (Section 6) |
| Redis queue backed up > 1000 jobs | At any time | Scale worker count; check for hung jobs |
| Stripe webhook failures | > 3 in 1 hour | Check Stripe dashboard; verify endpoint URL |

---

## 5. Common Operational Tasks

### 5.1 Manually Trigger Document Reprocessing

```bash
# If a document is stuck in 'processing' status
# Option 1: Via API
curl -X POST https://api.velora.app/api/v1/knowledge/reprocess/:documentId \
  -H "Authorization: Bearer <admin_token>"

# Option 2: Direct BullMQ
node -e "
const { Queue } = require('bullmq');
const q = new Queue('documents', { connection: { url: process.env.REDIS_URL } });
q.add('process-document', { documentId: 'uuid-here' });
"
```

### 5.2 Check and Clear Stuck Jobs

```bash
# Check queue status
node -e "
const { Queue } = require('bullmq');
const q = new Queue('documents', { connection: { url: process.env.REDIS_URL } });
q.getJobCounts().then(console.log);
"
# Shows: { waiting, active, completed, failed, delayed }

# Clear failed jobs
q.clean(0, 'failed');
```

### 5.3 Reset Conversation Count for Testing

```sql
-- In Supabase SQL Editor (staging only)
UPDATE workspaces
SET conversation_count_this_month = 0
WHERE id = 'workspace-uuid-here';
```

### 5.4 Manually Disconnect WhatsApp

```sql
-- If integration is stuck in error state
UPDATE integrations
SET status = 'disconnected', meta_access_token = NULL
WHERE workspace_id = 'uuid' AND type = 'whatsapp';
```

---

## 6. Incident Response Procedure

### Severity Levels

| Level | Definition | Response Time |
|---|---|---|
| SEV-1 | Full outage — no users can use product | Immediate (< 15 min) |
| SEV-2 | Major feature broken (WhatsApp, billing) | < 1 hour |
| SEV-3 | Partial degradation (slow, minor feature broken) | < 4 hours |
| SEV-4 | Minor issue — cosmetic, logging, edge case | Next business day |

### SEV-1 Incident Runbook

```
1. DETECT
   - Betterstack alert fires OR customer reports down
   - Confirm: curl https://api.velora.app/ → not 200?

2. COMMUNICATE (within 5 min)
   - Post in #incidents Slack channel
   - If customer-facing: update status page

3. DIAGNOSE
   a. Check Oracle VM logs: docker compose logs -f backend
   b. Check Sentry: recent exceptions?
   c. Check Supabase dashboard: DB healthy?
   d. Check Upstash Redis: connected?
   e. Check OpenRouter status: status.openrouter.ai

4. MITIGATE
   - Recent deploy? → `git checkout <last-known-good-tag> && docker compose up -d --build`
   - DB issue? → Supabase support ticket + fail to maintenance mode
   - OpenRouter down? → Switch to direct OpenAI API (env var change)

5. RESOLVE
   - Confirm curl returns 200
   - Send 10 test messages end-to-end
   - Confirm WhatsApp webhook receiving

6. POST-MORTEM (within 24h)
   - Root cause documented
   - Timeline of events
   - Action items to prevent recurrence
```

---

---

# Part B — Playbook (Feature & Process Guides)

---

## Playbook 1: Onboarding a New Customer

```
1. Customer signs up (automatic)
2. If Growth/Pro: Stripe subscription confirmed
3. Customer goes through onboarding checklist
4. If stuck after 3 days: send automated "need help?" email
5. If still inactive after 7 days: manual outreach from founder
6. Target: customer sends first conversation within 7 days
```

---

## Playbook 2: WhatsApp Account Gets Flagged by Meta

**Trigger:** Customer reports WhatsApp disconnected or banned

```
1. Check integration status in Supabase: integrations.status
2. Check Meta Business Manager for violation notice
3. Common causes:
   a. Sent messages outside 24h window without template
   b. High spam rate (users marking as spam)
   c. Opt-out not respected
4. Immediate: disconnect integration in Velora dashboard
5. Review customer's conversation logs for policy violations
6. If template issue: help customer create approved templates
7. If spam issue: review bot persona, make responses less aggressive
8. Customer appeals to Meta via Business Manager
9. Timeline: Meta reviews in 1–7 business days
```

---

## Playbook 3: Customer Reports AI Giving Wrong Answers

**Trigger:** Customer support ticket about hallucination or wrong info

```
1. Get the specific message that triggered bad response
2. Check if relevant KB document exists for the topic
3. Check embeddings: did RAG retrieve relevant context?
   - Query: SELECT * FROM embeddings WHERE bot_id = X ORDER BY embedding <=> '[query vector]' LIMIT 5
4. If KB gap: guide customer to add FAQ entry or upload missing doc
5. If KB exists but retrieval failed: check similarity scores; may need to rephrase content
6. If prompt issue: review persona_prompt for overly open-ended instructions
7. Follow-up: check bot resolution rate improved in analytics
```

---

## Playbook 4: Customer Hitting Conversation Limit

**Trigger:** Customer contacts support about bot not responding

```
1. Check: SELECT conversation_count_this_month, plan FROM workspaces WHERE id = X
2. If at limit:
   a. Inform customer of current plan limit
   b. Offer to upgrade (link directly to billing page)
   c. If Growth customer: explain overage billing ($0.02/conversation)
3. If not at limit but bot not responding:
   a. Check bot is_active = true
   b. Check latest knowledge base documents have status = ready
   c. Check OpenRouter API status
   d. Review last error in server logs
```

---

## Playbook 5: Adding a New Plan or Changing Pricing

```
1. Update Stripe products/prices in Stripe dashboard
2. Update plan_limits config in backend (constants or DB config table)
3. Update pricing page in frontend
4. Update PRD pricing table
5. Communicate to existing customers (email) with 30 days notice
6. Grandfather existing customers: create Stripe coupon if needed
7. Deploy — pricing change is live immediately for new customers
```

---

## Playbook 6: Responding to a Compliance / GDPR Request

**Trigger:** Customer or end-user requests data deletion

```
1. Verify identity of requester (must be account owner or data subject)
2. If business owner account deletion:
   a. Soft-delete workspace: set deleted_at = now()
   b. Queue hard deletion for 30 days out
   c. Revoke Stripe subscription
   d. Invalidate all JWTs for workspace users
3. If end-user (lead) deletion request:
   a. Find contact by email/phone in leads table
   b. Null out PII: name, email, phone, query_summary
   c. Set opted_out = true
   d. Delete associated messages content (set content = '[deleted]')
4. Confirm deletion completed in writing to requester
5. Log deletion event in audit log
6. Complete within 30 days of request
```
