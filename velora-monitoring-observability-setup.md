# Velora — Monitoring & Observability Setup
### Agent Task List | Oracle Cloud VM + Cloudflare Pages | JavaScript

---

> **Stack context:** Backend on Oracle Cloud VM (Node.js/Express/Docker/Nginx), Frontend on Cloudflare Pages (React 18/Vite), Database on Supabase (Postgres + pgvector), Queue on Upstash Redis + BullMQ.

---

## Task 1 — UptimeRobot Health Endpoint + Monitor

### 1a. Build the health endpoint (backend — Oracle VM)

**File:** `server/src/routes/health.ts` *(create this file)*

Create two endpoints:

```javascript
GET /api/v1/health/liveness
  → Returns 200 { status: "ok", timestamp: ISO string }
  → No auth required
  → No DB call — pure process alive check

GET /api/v1/health/readiness
  → Returns 200 if DB + Redis are reachable
  → Returns 503 if either is down
  → Checks:
      1. await db.execute(sql`SELECT 1`)   — Supabase/Postgres
      2. await redis.ping()                 — Upstash Redis
  → Response shape:
     {
       status: "ok" | "degraded",
       db: "ok" | "error",
       redis: "ok" | "error",
       uptime_seconds: process.uptime()
     }
  → No auth required
```

**File:** `server/src/index.ts` *(edit)*

Register both health routes **before** any auth middleware so they are always publicly reachable, even when auth is broken:

```javascript
import healthRouter from './routes/health';
app.use('/api/v1/health', healthRouter); // MUST be before auth middleware
```

---

### 1b. Register monitors on UptimeRobot

- Go to **uptimerobot.com** → create free account
- Add Monitor → type: **HTTP(S)**
  - URL: `https://yourdomain.com/api/v1/health/liveness`
  - Check interval: **5 minutes**
  - Alert contacts: add your **phone number (SMS)** + **email**
- Add a second monitor for `/api/v1/health/readiness` (same settings)

---

## Task 2 — Sentry Error Tracking (Backend + Frontend)

### 2a. Backend — Oracle VM (Node.js/Express)

**Install:**
```bash
npm install @sentry/node @sentry/profiling-node
```

**File:** `server/src/instrument.ts` *(create this file)*

```javascript
import * as Sentry from '@sentry/node';
import { nodeProfilingIntegration } from '@sentry/profiling-node';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  integrations: [nodeProfilingIntegration()],
  tracesSampleRate: 0.1,
  profilesSampleRate: 0.1,
  environment: process.env.NODE_ENV,
});
```

**File:** `server/src/index.ts` *(edit)*

`instrument.ts` must be the **absolute first import** — before Express, before anything else:

```javascript
import './instrument';  // FIRST LINE — do not move this
import express from 'express';
// ... rest of imports
```

After all routes are registered, add the Sentry error handler **before** your generic error handler:

```javascript
import * as Sentry from '@sentry/node';

// All your routes here...

Sentry.setupExpressErrorHandler(app); // AFTER routes, BEFORE generic error handler
app.use(genericErrorHandler);         // your existing error handler
```

Capture unhandled rejections explicitly:

```javascript
process.on('unhandledRejection', (reason) => {
  Sentry.captureException(reason);
  logger.error({ reason }, 'Unhandled rejection');
});

process.on('uncaughtException', (error) => {
  Sentry.captureException(error);
  logger.error({ error }, 'Uncaught exception');
  process.exit(1);
});
```

---

### 2b. Frontend — Cloudflare Pages (React/Vite)

**Install:**
```bash
npm install @sentry/react
```

**File:** `client/src/main.tsx` *(edit)*

Add before `ReactDOM.createRoot`:

```javascript
import * as Sentry from '@sentry/react';

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  integrations: [Sentry.browserTracingIntegration()],
  tracesSampleRate: 0.1,
  environment: import.meta.env.MODE,
});
```

---

### 2c. Environment variables

**File:** `.env.production` on Oracle VM:
```
SENTRY_DSN=https://xxx@oyyy.ingest.sentry.io/zzz
```

**Cloudflare Pages Dashboard → Settings → Environment Variables:**
```
VITE_SENTRY_DSN=https://xxx@oyyy.ingest.sentry.io/zzz
```

---

### 2d. Sentry alert configuration (do this in Sentry dashboard)

- Project → **Alerts → Create Alert Rule**
- Rule 1: `Number of events > 5 in 5 minutes` → notify via **email**
- Rule 2: `New issue created` → notify via **email immediately**
- Install **Sentry mobile app** → enable push notifications

---

## Task 3 — AI Cost Guard on Every LLM Call

### 3a. Create the guard + logger utility

**File:** `server/src/lib/ai-guard.ts` *(create this file)*

```javascript
import { db } from '../db';
import { organizations, ai_sessions } from '../db/schema';
import { eq, gte, sum, count, and } from 'drizzle-orm';
import { AppError } from './errors';

const PLAN_MESSAGE_LIMITS = {
  starter: 1000,
  growth: 5000,
  scale: 20000,
};

const DAILY_COST_ALERT_USD = 5; // alert founder if any single day crosses $5

export async function guardAICall(orgId) {
  const org = await db.query.organizations.findFirst({
    where: eq(organizations.id, orgId),
    columns: { plan: true },
  });

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const usage = await db
    .select({ totalMessages: count(), totalCost: sum(ai_sessions.cost_usd) })
    .from(ai_sessions)
    .where(
      and(
        eq(ai_sessions.org_id, orgId),
        gte(ai_sessions.created_at, startOfMonth)
      )
    );

  const limit = PLAN_MESSAGE_LIMITS[org.plan];
  const used = usage[0].totalMessages ?? 0;

  if (used >= limit) {
    throw new AppError(
      'QUOTA_EXCEEDED',
      `Monthly AI message limit of ${limit} reached. Please upgrade your plan.`,
      429
    );
  }
}

export async function logAICall({ orgId, convId, model, inputTokens, outputTokens, costUsd, retrievalMs, generationMs, chunksRetrieved, avgSimilarity }) {
  await db.insert(ai_sessions).values({
    org_id: orgId,
    conv_id: convId,
    model,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    cost_usd: costUsd,
    metadata: {
      retrieval_ms: retrievalMs,
      generation_ms: generationMs,
      chunks_retrieved: chunksRetrieved,
      avg_similarity: avgSimilarity,
    },
  });
}
```

---

### 3b. Wrap every AI call with the guard

**Every service that calls OpenAI/Claude must follow this exact pattern — no exceptions:**

```javascript
import { guardAICall, logAICall } from '../lib/ai-guard';

// Inside your AI service function:
await guardAICall(orgId);            // throws 429 if over quota — stops the call

const retrievalStart = Date.now();
const chunks = await retrieveContext(orgId, query);
const retrievalMs = Date.now() - retrievalStart;

const generationStart = Date.now();
const result = await callLLM(chunks, query);
const generationMs = Date.now() - generationStart;

await logAICall({
  orgId,
  convId,
  model: 'gpt-4o-mini',
  inputTokens: result.usage.prompt_tokens,
  outputTokens: result.usage.completion_tokens,
  costUsd: calculateCost(result.usage),
  retrievalMs,
  generationMs,
  chunksRetrieved: chunks.length,
  avgSimilarity: chunks.reduce((a, c) => a + c.similarity, 0) / chunks.length,
});
```

---

### 3c. Daily cost alert BullMQ job

**File:** `server/src/jobs/daily-cost-check.ts` *(create this file)*

```javascript
// Runs at midnight IST (18:30 UTC) via BullMQ cron
// 1. Sum all ai_sessions.cost_usd for yesterday across all orgs
// 2. If total > DAILY_COST_ALERT_USD → send email alert to founder
// 3. Log per-org breakdown to costs_daily table for audit trail
// 4. Flag any single org consuming > 20% of total daily cost (abuse check)
```

Register in your BullMQ scheduler with cron: `'30 18 * * *'` (18:30 UTC = 00:00 IST).

---

### 3d. Emergency AI kill switch

**File:** `.env.production` on Oracle VM — add this variable:
```
AI_KILL_SWITCH=false
```

In your AI service, check this before every call:

```javascript
if (process.env.AI_KILL_SWITCH === 'true') {
  return { text: "Our AI is briefly unavailable. A human agent will respond shortly.", fallback: true };
}
```

To activate during a cost spike: SSH into VM → update `.env.production` → `docker compose up -d`. Takes under 60 seconds.

---

## Task 4 — Incident Runbook (Markdown in repo)

**File:** `docs/runbook-incident.md` *(create this file in repo root)*

```markdown
# Velora Incident Runbook

> Last updated: [date]
> Stack: Oracle Cloud VM (backend) + Cloudflare Pages (frontend) + Supabase + Upstash Redis

---

## Incident 1 — App is Down (UptimeRobot alert fired)

### Step 1 — Confirm it's real (2 min)
curl https://yourdomain.com/api/v1/health/liveness
- 200 response → false alarm, go back to sleep
- Timeout or 5xx → continue to Step 2

### Step 2 — Find the failing layer (5 min)
Check in this order:
1. Cloudflare status:     cloudflarestatus.com
2. Oracle Cloud status:   ocistatus.oracle.com
3. SSH into VM:           ssh ubuntu@<VM_IP>
4. Container status:      docker ps -a
5. App logs:              docker logs velora-backend --tail=100
6. Supabase health:       supabase.com/dashboard → your project

### Step 3 — Common fixes

| Symptom                     | Fix                                                        |
|-----------------------------|------------------------------------------------------------|
| Container exited (OOMKill)  | docker compose up -d; add swap to VM if recurring         |
| Container in restart loop   | docker logs → find root error → fix env var or rollback   |
| Nginx 502 Bad Gateway       | Node process crashed; docker compose restart app           |
| DB connections exhausted    | Enable PgBouncer in Supabase dashboard (pooler mode)       |
| Bad deploy broke prod       | git revert HEAD && git push (auto-redeploys via CI)        |
| Redis unavailable           | Check Upstash dashboard; app degrades gracefully           |

### Step 4 — Rollback procedure
ssh ubuntu@<VM_IP>
cd /opt/velora
docker compose up -d --scale app=0
# Edit compose.yml → set image tag to last known good version
docker compose up -d

### Step 5 — Communicate to users
1. Update status page immediately: status.yourdomain.com
   → "We are investigating an issue affecting [component]. Updates every 15 minutes."
2. If outage > 15 minutes:
   → WhatsApp broadcast to all active org admins

---

## Incident 2 — AI Costs Spiking

### Step 1 — Identify the source
Run in Supabase SQL editor:
SELECT org_id, COUNT(*) as msg_count, SUM(cost_usd) as total_cost
FROM ai_sessions
WHERE created_at > NOW() - INTERVAL '1 hour'
GROUP BY org_id
ORDER BY total_cost DESC
LIMIT 10;

### Step 2 — Contain it
- If one org is abusing: UPDATE organizations SET plan_quota_override = 0 WHERE id = '<org_id>';
- If platform-wide: Set AI_KILL_SWITCH=true in .env.production + docker compose up -d

### Step 3 — Investigate
- Check ai_sessions.metadata for that org — look for looping conversations
- Check if a webhook is firing in a loop (WhatsApp delivery receipt loop)
- Check BullMQ dashboard for stuck/retrying jobs

---

## Incident 3 — RAG Accuracy Dropped

### Step 1 — Confirm the drop
SELECT 
  AVG((metadata->>'avg_similarity')::float) as avg_sim,
  COUNT(*) as total_calls
FROM ai_sessions
WHERE created_at > NOW() - INTERVAL '2 hours';

If avg_similarity < 0.70 → embeddings are broken. If avg_similarity is fine → LLM prompt issue.

### Step 2 — Embedding mismatch fix
- Check EMBEDDING_MODEL env var on VM matches the model used when docs were embedded
- If mismatch: re-embed the affected org's knowledge base via POST /api/v1/admin/reembed/:orgId

### Step 3 — Prompt regression fix
git log server/src/lib/prompts.ts
git diff HEAD~1 server/src/lib/prompts.ts
# If prompt was recently changed, revert it

---

## Quick Reference

| Resource              | URL / Command                                      |
|-----------------------|----------------------------------------------------|
| SSH into VM           | ssh ubuntu@<VM_IP> -i ~/.ssh/velora_oracle         |
| View app logs         | docker logs velora-backend --follow                |
| Restart app           | docker compose restart app                         |
| Full restart          | docker compose down && docker compose up -d        |
| Supabase dashboard    | supabase.com/dashboard                             |
| Upstash dashboard     | console.upstash.com                                |
| Sentry issues         | sentry.io/organizations/velora/issues              |
| UptimeRobot           | uptimerobot.com/dashboard                          |
| Status page           | instatus.com/dashboard                             |
| Cloudflare Pages      | dash.cloudflare.com → Pages                        |
```

---

## Task 5 — Instatus Status Page

- Go to **instatus.com** → create free account
- Create new status page → name: **"Velora Status"**
- Add these components:
  - `API & Backend`
  - `WhatsApp Bot`
  - `Dashboard (Web App)`
  - `AI Features`
- **Connect UptimeRobot integration:**
  - Instatus Dashboard → Integrations → UptimeRobot → connect your account
  - Map each UptimeRobot monitor to the corresponding Instatus component
  - When a monitor goes down, the status page updates automatically
- **Custom domain:**
  - Instatus settings → custom domain → `status.yourdomain.com`
  - In Cloudflare DNS → add CNAME record: `status` → `yourpage.instatus.com`
- **Add status page link to app footer:**
  - Link text: `System Status`
  - URL: `https://status.yourdomain.com`

---

## Summary — Files to Create / Edit

| Action | File Path |
|--------|-----------|
| CREATE | `server/src/routes/health.ts` |
| CREATE | `server/src/instrument.ts` |
| CREATE | `server/src/lib/ai-guard.ts` |
| CREATE | `server/src/jobs/daily-cost-check.ts` |
| CREATE | `docs/runbook-incident.md` |
| EDIT   | `server/src/index.ts` — add health routes + Sentry handler |
| EDIT   | `client/src/main.tsx` — add Sentry init |
| EDIT   | `.env.production` — add SENTRY_DSN + AI_KILL_SWITCH |
| EDIT   | Cloudflare Pages env vars — add VITE_SENTRY_DSN |

## Summary — External Services to Set Up

| Service | Action |
|---------|--------|
| UptimeRobot | Create account + 2 monitors (liveness + readiness) |
| Sentry | Create project + configure alert rules + install mobile app |
| Instatus | Create status page + connect UptimeRobot + set custom domain |

---

*Fill in `<VM_IP>` and `yourdomain.com` placeholders before handing this to an agent.*
