# 🚀 VELORA — PRODUCTION READINESS ROADMAP
## Comprehensive Plan to Hit 10/10 on All 12 Areas

**Target:** Production-grade code, fully tested, monitored, and deployable  
**Timeline:** 6 weeks (if executed daily)  
**Owner:** CLI Agent + Team

---

## 📋 MASTER TODO LIST

### **PHASE 1: CRITICAL BLOCKERS (Week 1-2)**
**Goal:** Remove all blocking issues before any production traffic

#### Phase 1A: Testing Infrastructure & Coverage
**Status:** BLOCKER 🔴
**Current:** 1/10 | **Target:** 10/10

**Tech Stack:**
- `vitest` — Unit testing (faster than Jest, ESM native)
- `supertest` — HTTP assertion library
- `@testing-library/react` — Component testing
- `@vitest/ui` — Test dashboard
- `c8` — Code coverage reporter
- `happy-dom` — Lightweight DOM for testing

**Deliverables:**

```bash
# 1. Install dependencies
npm install --save-dev vitest @vitest/ui supertest @testing-library/react @testing-library/jest-dom happy-dom c8

# 2. Create test infrastructure
server/
  ├── tests/
  │   ├── setup.js
  │   ├── unit/
  │   │   ├── services/
  │   │   │   ├── ai.openrouter.test.js
  │   │   │   ├── ai.rag.test.js
  │   │   │   ├── ai.intent.test.js
  │   │   │   ├── ai.scoring.test.js
  │   │   │   ├── ai.strategy.test.js
  │   │   │   ├── embedding.embedder.test.js
  │   │   │   ├── embedding.chunker.test.js
  │   │   │   ├── knowledge.parser.test.js
  │   │   │   ├── knowledge.hasher.test.js
  │   │   │   └── whatsapp.router.test.js
  │   │   └── middleware/
  │   │       ├── auth.test.js
  │   │       ├── validate.test.js
  │   │       └── errorHandler.test.js
  │   ├── integration/
  │   │   ├── routes/
  │   │   │   ├── auth.integration.test.js
  │   │   │   ├── bots.integration.test.js
  │   │   │   ├── message.integration.test.js
  │   │   │   ├── knowledge.integration.test.js
  │   │   │   ├── webhooks.integration.test.js
  │   │   │   ├── workspaces.integration.test.js
  │   │   │   ├── dashboard.integration.test.js
  │   │   │   ├── conversations.integration.test.js
  │   │   │   ├── leads.integration.test.js
  │   │   │   └── billing.integration.test.js
  │   │   └── workers/
  │   │       ├── knowledgeWorker.integration.test.js
  │   │       └── actionWorker.integration.test.js
  │   └── e2e/
  │       ├── userJourney.test.js
  │       ├── whatsappFlow.test.js
  │       ├── automationFlow.test.js
  │       └── multiTenant.test.js
  └── vitest.config.js

client/
  └── src/
      └── __tests__/
          ├── setup.js
          ├── components/
          │   ├── App.test.jsx
          │   ├── ProtectedRoute.test.jsx
          │   └── ErrorBoundary.test.jsx
          ├── hooks/
          │   ├── useApi.test.js
          │   ├── useRealtime.test.js
          │   └── useRealtimeInbox.test.js
          ├── store/
          │   └── authStore.test.js
          ├── lib/
          │   └── api.test.js
          └── pages/
              └── Auth.test.jsx
```

**Tasks:**

1. **Server Test Infrastructure**
   - [ ] Create `server/vitest.config.js`
   - [ ] Create `server/tests/setup.js` with mocks for Supabase, Redis, etc.
   - [ ] Create test utilities: `server/tests/helpers.js`
     - `createTestUser()` — Generate mock JWT
     - `createTestWorkspace()` — Mock workspace
     - `createTestBot()` — Mock bot
     - Mock Supabase responses
     - Mock OpenRouter responses

2. **Unit Tests for Services (15 tests minimum each)**
   - [ ] `services/ai/openrouter.test.js`
     - Test successful LLM call
     - Test API error handling (429, 500, timeout)
     - Test empty response handling
     - Test JSON mode
   - [ ] `services/ai/rag.test.js`
     - Test RAG with context found
     - Test RAG with no context (fallback)
     - Test embedding failure graceful fallback
     - Test history sanitization
   - [ ] `services/ai/intent.test.js`
     - Test intent classification
     - Test confidence scoring
     - Test signal detection
   - [ ] `services/ai/scoring.test.js`
     - Test lead score calculation
     - Test handoff threshold
     - Test contact info detection
   - [ ] `services/embedding/embedder.test.js`
     - Test single embedding
     - Test batch embedding
     - Test empty input handling
     - Test API fallback (OpenAI → OpenRouter)
   - [ ] `services/embedding/chunker.test.js`
     - Test various chunk sizes
     - Test overlap logic
     - Test empty text handling
     - Test separator preference

3. **Integration Tests for All Routes**
   - [ ] `routes/bots.integration.test.js` (5 tests)
     - POST /api/bots (create) — with auth, without auth, invalid body, plan limit
     - GET /api/bots (list)
     - GET /api/bots/:id (detail)
     - PATCH /api/bots/:id (update)
     - DELETE /api/bots/:id (delete)
   - [ ] `routes/message.integration.test.js` (3 tests)
     - POST /api/message (dashboard)
     - POST /api/message/widget (public)
     - Error handling (bot not found, invalid schema)
   - [ ] `routes/knowledge.integration.test.js` (5 tests)
     - POST /api/knowledge/upload
     - POST /api/knowledge/text
     - POST /api/knowledge/url
     - POST /api/knowledge/faq
     - GET /api/knowledge/:botId
     - DELETE /api/knowledge/:id
   - [ ] `routes/webhooks.integration.test.js` (3 tests)
     - GET /api/webhooks/whatsapp (verification)
     - POST /api/webhooks/whatsapp (message handling + signature verification)
     - Invalid signature rejection
   - [ ] `middleware/auth.test.js` (6 tests)
     - verifyJWT with valid token
     - verifyJWT with invalid token
     - requireWorkspace with valid workspace
     - requireWorkspace with invalid workspace
     - requireRole with sufficient role
     - requireRole with insufficient role

4. **E2E Tests (3 critical user journeys)**
   - [ ] `userJourney.test.js`
     - User signup → Create workspace → Create bot → Success
   - [ ] `whatsappFlow.test.js`
     - Incoming WhatsApp message → Intent classification → RAG → LLM response → Webhook reply
   - [ ] `multiTenant.test.js`
     - User A cannot see User B's data
     - Bot A cannot use Bot B's knowledge base
     - Workspace isolation enforced

5. **Client Tests**
   - [ ] `authStore.test.js` — Login, logout, session persistence
   - [ ] `useApi.test.js` — API interceptors, error handling
   - [ ] `App.test.jsx` — Route guards, redirects

6. **Update package.json scripts:**
   ```json
   {
     "test": "vitest run",
     "test:watch": "vitest",
     "test:ui": "vitest --ui",
     "test:coverage": "vitest run --coverage",
     "test:integration": "vitest run --include '**/*.integration.test.js'",
     "test:e2e": "vitest run --include '**/*.e2e.test.js'"
   }
   ```

**Acceptance Criteria:**
- [ ] All tests pass (`npm test`)
- [ ] Code coverage ≥ 80% overall, ≥ 90% for critical paths
- [ ] Coverage report generated: `coverage/index.html` viewable
- [ ] No pending tests (`test.todo()`)

---

#### Phase 1B: Fix Critical Dependency Issues
**Status:** BLOCKER 🔴
**Current:** 5/10 | **Target:** 10/10

**Tasks:**

1. **Downgrade Express (1 hour)**
   ```bash
   npm uninstall express
   npm install express@^4.18.2
   ```
   - [ ] Test all routes still work
   - [ ] Verify no breaking changes in middleware

2. **Update unstable packages**
   ```bash
   npm install --latest \
     @supabase/supabase-js@latest \
     zod@latest \
     bullmq@latest
   ```
   - [ ] Run tests after each upgrade
   - [ ] Check changelog for breaking changes

3. **Add missing production packages**
   ```bash
   npm install \
     pino@^9.0.0 \
     pino-pretty@^11.0.0 \
     dotenv-cli@^7.4.0 \
     helmet@^8.1.0
   npm install --save-dev \
     @sentry/node@^7.100.0
   ```

4. **Update .env.example with all required vars**
   ```bash
   # Add:
   LOG_LEVEL=info
   SENTRY_DSN=https://...
   REDIS_URL=redis://...
   ENVIRONMENT=production
   ```

**Acceptance Criteria:**
- [ ] `npm audit` returns 0 vulnerabilities
- [ ] `npm outdated` shows only intentional minor version locks
- [ ] All tests pass with new versions

---

#### Phase 1C: Structured Logging Implementation
**Status:** BLOCKER 🔴
**Current:** 1/10 | **Target:** 10/10

**Tech Stack:**
- `pino` — Fast, structured JSON logging
- `pino-http` — HTTP request logger middleware
- `pino-pretty` — Human-readable output in dev

**Deliverables:**

1. **Create logging infrastructure**
   ```
   server/
   ├── lib/
   │   └── logger.js                    # Central logger instance
   ├── middleware/
   │   └── requestLogger.js             # HTTP request logging middleware
   └── config/
       └── logging.js                   # Logging configuration
   ```

2. **server/lib/logger.js**
   ```javascript
   import pino from 'pino';
   
   const logLevel = process.env.LOG_LEVEL || 'info';
   
   export const logger = pino({
     level: logLevel,
     transport: process.env.NODE_ENV === 'development'
       ? { target: 'pino-pretty', options: { colorize: true } }
       : undefined,
   });
   
   // Request logger with correlation ID
   export const createRequestLogger = (req, res, next) => {
     req.id = req.headers['x-request-id'] || generateUUID();
     res.setHeader('x-request-id', req.id);
     
     logger.info({
       requestId: req.id,
       method: req.method,
       path: req.path,
       timestamp: new Date().toISOString(),
     }, 'incoming-request');
     
     next();
   };
   ```

3. **Replace all console.log/console.error:**
   ```bash
   # Before
   console.error("[OpenRouter] Network error:", err.message);
   
   # After
   logger.error({
     service: 'openrouter',
     error: err.message,
     stack: err.stack,
     requestId: req.id,
   }, 'openrouter-network-error');
   ```

4. **Tasks:**
   - [ ] Create `server/lib/logger.js` with pino config
   - [ ] Create `server/middleware/requestLogger.js`
   - [ ] Mount logger middleware in `app.js` (first middleware)
   - [ ] Replace **all** `console.log/error/warn` in:
     - [ ] All routes (10 files)
     - [ ] All services (8 files)
     - [ ] All workers (2 files)
     - [ ] All middleware (4 files)
   - [ ] Add request ID to all database queries
   - [ ] Add error logging to error handler with stack traces
   - [ ] Test logging output: `LOG_LEVEL=debug npm test`

**Example Replacements:**

```javascript
// ❌ Before
console.error("[bots/create] Error:", insertError.message);

// ✅ After
logger.error({
  botId: bot.id,
  workspaceId: req.workspaceId,
  userId: req.user.id,
  error: insertError.message,
  stack: insertError.stack,
  requestId: req.id,
}, 'bot-creation-failed');
```

**Acceptance Criteria:**
- [ ] All console statements removed (except one startup banner in index.js)
- [ ] JSON logs readable with `jq` filter
- [ ] Request correlation IDs in all logs
- [ ] Error logs include stack traces
- [ ] Startup logs show logger initialization

---

#### Phase 1D: Remove Debug Code & Polish
**Status:** BLOCKER 🔴

**Tasks:**
- [ ] Remove debug route logger in `server/routes/bots.js:19`
- [ ] Remove all `console.log` (replaced with logger)
- [ ] Remove all `// TODO` comments that aren't tracked issues
- [ ] Remove `test-imports.mjs` (unused)
- [ ] Remove `get-bot-api-key.js` (unused)
- [ ] Add `.prettierrc` for consistent formatting
- [ ] Add `.eslint-rules.js` for strict rules

**Acceptance Criteria:**
- [ ] `npm run lint` returns 0 errors
- [ ] No debug code in any file
- [ ] All TODOs tracked in GitHub issues

---

### **PHASE 2: OBSERVABILITY & MONITORING (Week 2-3)**
**Goal:** Know what's happening in production at all times

#### Phase 2A: Health Checks & Readiness Probes
**Status:** 3/10 | **Target:** 10/10

**Deliverables:**

1. **Create health check routes**
   ```
   server/routes/health.js     # New file
   ```

2. **server/routes/health.js**
   ```javascript
   import { Router } from 'express';
   import { supabase } from '../supabaseClient.js';
   import { connection as redis } from '../workers/queue.js';
   import { logger } from '../lib/logger.js';
   
   const router = Router();
   
   // ✅ GET /health — Quick health check (load balancer)
   router.get('/', (req, res) => {
     res.status(200).json({
       status: 'ok',
       timestamp: new Date().toISOString(),
       uptime: process.uptime(),
       version: '2.0.0',
     });
   });
   
   // 🔍 GET /health/ready — Readiness probe (deployment)
   router.get('/ready', async (req, res) => {
     try {
       // Check database
       const { data, error } = await supabase.from('workspaces').select('id').limit(1);
       if (error) throw new Error(`DB: ${error.message}`);
       
       // Check Redis
       await redis.ping();
       
       res.status(200).json({
         status: 'ready',
        checks: { database: 'ok', redis: 'ok' },
       });
     } catch (err) {
       logger.error({ error: err.message }, 'readiness-check-failed');
       res.status(503).json({
         status: 'not-ready',
         checks: { database: 'error', redis: 'error' },
       });
     }
   });
   
   // 🏥 GET /health/live — Liveness probe (k8s/docker)
   router.get('/live', (req, res) => {
     res.status(200).json({ status: 'alive' });
   });
   
   export default router;
   ```

3. **Mount in app.js:**
   ```javascript
   import healthRoutes from './routes/health.js';
   app.use('/health', healthRoutes);
   ```

4. **Tasks:**
   - [ ] Create `server/routes/health.js`
   - [ ] Mount in `server/app.js`
   - [ ] Test manually: `curl http://localhost:5000/health`
   - [ ] Test with degraded database: `curl http://localhost:5000/health/ready`
   - [ ] Add health checks to Docker healthCheck
   - [ ] Document health endpoints in API docs

**Acceptance Criteria:**
- [ ] GET `/health` returns 200 with uptime
- [ ] GET `/health/ready` returns 200 when all systems OK, 503 when degraded
- [ ] GET `/health/live` used by container orchestration

---

#### Phase 2B: Error Tracking (Sentry Integration)
**Status:** 0/10 | **Target:** 10/10

**Tech:** Sentry for error tracking + performance monitoring

**Deliverables:**

1. **Create error tracking setup**
   ```
   server/lib/sentry.js        # New file
   ```

2. **server/lib/sentry.js**
   ```javascript
   import * as Sentry from '@sentry/node';
   import { nodeProfilingIntegration } from '@sentry/profiling-node';
   
   export function initSentry() {
     const dsn = process.env.SENTRY_DSN;
     if (!dsn) return; // Skip if not configured
     
     Sentry.init({
       dsn,
       environment: process.env.NODE_ENV || 'development',
       tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
       profilesSampleRate: 0.1,
       integrations: [
         nodeProfilingIntegration(),
         new Sentry.Integrations.Http({ tracing: true }),
         new Sentry.Integrations.Express({ request: true, serverName: true }),
       ],
     });
   }
   
   export { Sentry };
   ```

3. **Update server/index.js:**
   ```javascript
   import { initSentry, Sentry } from './lib/sentry.js';
   initSentry();
   
   const server = app.listen(PORT, () => {
     // ... existing code
   });
   
   // Sentry error handler (last)
   app.use(Sentry.Handlers.errorHandler());
   ```

4. **Wrap critical operations:**
   ```javascript
   // In services/ai/openrouter.js
   try {
     response = await fetch(OPENROUTER_API_URL, {...});
   } catch (err) {
     Sentry.captureException(err, {
       tags: { service: 'openrouter', operation: 'chatCompletion' },
       level: 'error',
     });
     throw err;
   }
   ```

5. **Tasks:**
   - [ ] Create `server/lib/sentry.js`
   - [ ] Add `@sentry/node` and `@sentry/profiling-node` to dependencies
   - [ ] Update `server/index.js` to init Sentry
   - [ ] Mount Sentry middleware in `server/app.js`
   - [ ] Add Sentry error capture to all AI service calls
   - [ ] Add Sentry error capture to all webhook handlers
   - [ ] Test: Visit https://sentry.io to verify errors tracked
   - [ ] Create Sentry project, get DSN, add to .env

**Acceptance Criteria:**
- [ ] Sentry DSN configured in .env
- [ ] Test error captured in Sentry UI: `throw new Error("test")`
- [ ] Performance traces show request durations
- [ ] Errors include user context (workspace_id, user_id)

---

#### Phase 2C: Performance Monitoring
**Status:** 0/10 | **Target:** 10/10

**Tech:** Custom metrics + database query monitoring

**Deliverables:**

1. **Create metrics collector**
   ```
   server/lib/metrics.js       # New file
   ```

2. **server/lib/metrics.js**
   ```javascript
   import { logger } from './logger.js';
   
   const metrics = {
     apiRequests: { total: 0, byRoute: {}, byStatus: {} },
     dbQueries: { total: 0, byTable: {}, slowest: [] },
     aiCalls: { total: 0, byModel: {}, errors: 0 },
   };
   
   export function trackApiRequest(req, res, duration) {
     metrics.apiRequests.total++;
     metrics.apiRequests.byRoute[req.path] = (metrics.apiRequests.byRoute[req.path] || 0) + 1;
     metrics.apiRequests.byStatus[res.statusCode] = (metrics.apiRequests.byStatus[res.statusCode] || 0) + 1;
     
     if (duration > 1000) {
       logger.warn({ route: req.path, duration }, 'slow-request');
     }
   }
   
   export function trackDbQuery(table, duration) {
     metrics.dbQueries.total++;
     metrics.dbQueries.byTable[table] = (metrics.dbQueries.byTable[table] || 0) + 1;
     
     if (duration > 500) {
       metrics.dbQueries.slowest.push({ table, duration, timestamp: Date.now() });
       logger.warn({ table, duration }, 'slow-query');
     }
   }
   
   export function trackAiCall(model, duration, success) {
     metrics.aiCalls.total++;
     metrics.aiCalls.byModel[model] = (metrics.aiCalls.byModel[model] || 0) + 1;
     if (!success) metrics.aiCalls.errors++;
     
     if (duration > 5000) {
       logger.warn({ model, duration }, 'slow-ai-call');
     }
   }
   
   export function getMetrics() {
     return metrics;
   }
   ```

3. **Add metrics endpoint:**
   ```javascript
   // In routes/health.js
   router.get('/metrics', (req, res) => {
     // Only allow from internal/admin
     if (req.ip !== '127.0.0.1' && req.ip !== '::1') {
       return res.status(403).json({ error: 'forbidden' });
     }
     res.json(getMetrics());
   });
   ```

4. **Tasks:**
   - [ ] Create `server/lib/metrics.js`
   - [ ] Add request timing middleware in `app.js`
   - [ ] Add database query tracking in all routes
   - [ ] Add AI call tracking in `services/ai/*`
   - [ ] Add metrics endpoint to `/health/metrics`
   - [ ] Create simple metrics dashboard (optional: Grafana JSON)

**Acceptance Criteria:**
- [ ] GET `/health/metrics` returns JSON with API/DB/AI stats
- [ ] Slow requests (>1s) logged automatically
- [ ] Slow queries (>500ms) logged automatically

---

### **PHASE 3: SECURITY HARDENING (Week 3)**
**Goal:** Prevent all major attack vectors

#### Phase 3A: Input Sanitization & Validation
**Status:** 7/10 | **Target:** 10/10

**Tasks:**

1. **Install sanitization library**
   ```bash
   npm install xss html-entities
   ```

2. **Create sanitizer utility**
   ```
   server/lib/sanitizer.js     # New file
   ```

3. **server/lib/sanitizer.js**
   ```javascript
   import xss from 'xss';
   
   // Strict whitelist—only allow basic formatting
   const whitelistConfig = {
     whiteList: {
       b: [],
       i: [],
       u: [],
       br: [],
       p: [],
     },
     stripIgnoredTag: true,
   };
   
   export function sanitizeUserInput(input) {
     return xss(input, whitelistConfig);
   }
   
   export function validatePeronaPrompt(prompt) {
     // Check for prompt injection patterns
     const injectionPatterns = [
       /ignore previous instructions/i,
       /system prompt/i,
       /you are now/i,
     ];
     
     for (const pattern of injectionPatterns) {
       if (pattern.test(prompt)) {
         throw new Error('Prompt contains suspicious patterns');
       }
     }
     
     return prompt;
   }
   ```

4. **Apply sanitization:**
   - [ ] Sanitize all user messages before RAG in `routes/message.js`
   - [ ] Validate persona prompts in `routes/bots.js` (create/update)
   - [ ] Sanitize knowledge base content before storage
   - [ ] Sanitize FAQ questions/answers
   - [ ] Add tests for XSS prevention

5. **Enhanced Zod schemas:**
   ```javascript
   // In schemas/index.js
   export const DashboardMessageSchema = z.object({
     message: z
       .string()
       .min(1)
       .max(2000)
       .strict() // Reject null bytes
       .transform(msg => sanitizeUserInput(msg)),
     bot_id: uuid,
   });
   ```

**Acceptance Criteria:**
- [ ] XSS payloads sanitized: `<script>alert('xss')</script>` → harmless
- [ ] Prompt injection attempts blocked
- [ ] Tests verify sanitization works

---

#### Phase 3B: Webhook Security Hardening
**Status:** 7/10 | **Target:** 10/10

**Tasks:**

1. **Rate limit webhooks**
   ```javascript
   // In routes/webhooks.js
   router.post('/whatsapp', webhookLimiter, express.json(), async (req, res) => {
     // ...
   });
   
   // Add to middleware/rateLimit.js
   export const webhookLimiter = rateLimit({
     windowMs: 60 * 1000,
     max: 100, // 100 webhooks per minute
     keyGenerator: (req) => req.headers['x-forwarded-for'] || req.ip,
   });
   ```

2. **Add webhook signature verification tests**
   - [ ] Valid signature accepted
   - [ ] Invalid signature rejected
   - [ ] Timing attack resistant (using crypto.timingSafeEqual)
   - [ ] Body tampering detected

3. **Add payload validation**
   ```javascript
   // Validate webhook body structure
   const WhatsAppWebhookSchema = z.object({
     object: z.literal('whatsapp_business_account'),
     entry: z.array(z.object({
       id: z.string(),
       changes: z.array(z.object({
         value: z.object({
           messaging_product: z.literal('whatsapp'),
           messages: z.array(z.object({
             from: z.string(),
             body: z.string(),
           })).optional(),
         }),
       })),
     })),
   });
   ```

4. **Add webhook event deduplication**
   ```javascript
   // Prevent re-processing same webhook
   const processedWebhooks = new Set();
   const WEBHOOK_TTL = 5 * 60 * 1000; // 5 mins
   
   export function isWebhookProcessed(webhookId) {
     return processedWebhooks.has(webhookId);
   }
   ```

**Acceptance Criteria:**
- [ ] Webhook signature verification is cryptographically sound
- [ ] Rate limiting prevents webhook spam
- [ ] Duplicate webhooks rejected
- [ ] All webhook tests pass

---

#### Phase 3C: API Key Rotation & Audit
**Status:** 5/10 | **Target:** 10/10

**Tasks:**

1. **Add API key rotation endpoint**
   ```
   server/routes/bots.js       # Add rotateApiKey endpoint
   ```

2. **Add to routes/bots.js:**
   ```javascript
   // POST /api/bots/:id/rotate-keys
   router.post(
     '/:id/rotate-keys',
     verifyJWT,
     requireWorkspace,
     requireRole('admin'),
     validateParams(UUIDParamSchema),
     async (req, res, next) => {
       try {
         const newApiKey = generateSecureToken(32);
         
         const { data: bot, error } = await supabaseAdmin
           .from('bots')
           .update({ api_key: newApiKey })
           .eq('id', req.params.id)
           .eq('workspace_id', req.workspaceId)
           .select()
           .single();
         
         if (error) throw new AppError("Failed to rotate API key", 500);
         
         logger.info({
           botId: bot.id,
           userId: req.user.id,
           action: 'api-key-rotated',
         }, 'security-audit');
         
         return res.status(200).json({
           message: 'API key rotated successfully',
           new_api_key: newApiKey, // Show once
         });
       } catch (err) {
         next(err);
       }
     }
   );
   ```

3. **Add API key audit logging**
   ```
   server/services/audit/keyAudit.js    # New file
   ```

4. **Add audit table to migrations**
   ```sql
   CREATE TABLE api_key_audits (
     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
     workspace_id UUID NOT NULL REFERENCES workspaces(id),
     bot_id UUID NOT NULL REFERENCES bots(id),
     user_id UUID NOT NULL REFERENCES users(id),
     action TEXT NOT NULL,
     old_key_hash VARCHAR(255),
     new_key_hash VARCHAR(255),
     ip_address INET,
     created_at TIMESTAMPTZ DEFAULT now()
   );
   ```

**Acceptance Criteria:**
- [ ] API key rotation endpoint works
- [ ] Old key immediately invalidated
- [ ] Audit log created
- [ ] Tests verify rotation

---

#### Phase 3D: Environment Variable Security
**Status:** 8/10 | **Target:** 10/10

**Tasks:**

1. **Require critical vars in production**
   ```javascript
   // Update server/index.js
   if (NODE_ENV === 'production') {
     const criticalDev = { REDIS_URL };
     for (const [key, value] of Object.entries(criticalDev)) {
       if (!value) {
         logger.error(`❌ FATAL: ${key} required in production`);
         process.exit(1);
       }
     }
   }
   ```

2. **Add env validation schema**
   ```
   server/lib/envValidator.js  # New file
   ```

3. **server/lib/envValidator.js**
   ```javascript
   import { z } from 'zod';
   
   const envSchema = z.object({
     NODE_ENV: z.enum(['development', 'staging', 'production']),
     PORT: z.coerce.number().default(5000),
     SUPABASE_URL: z.string().url(),
     SUPABASE_KEY: z.string(),
     SUPABASE_SERVICE_KEY: z.string().optional(),
     OPENROUTER_API_KEY: z.string(),
     ALLOWED_ORIGIN: z.string().default('http://localhost:5173'),
     WHATSAPP_WEBHOOK_VERIFY_TOKEN: z.string().optional(),
     WHATSAPP_WEBHOOK_SECRET: z.string().optional(),
     REDIS_URL: z.string().url().optional(),
     LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
     SENTRY_DSN: z.string().url().optional(),
   });
   
   export function validateEnv() {
     const result = envSchema.safeParse(process.env);
     if (!result.success) {
       const errors = result.error.errors.map(e => `${e.path[0]}: ${e.message}`);
       throw new Error(`Environment validation failed:\n${errors.join('\n')}`);
     }
     return result.data;
   }
   ```

4. **Call in server/index.js:**
   ```javascript
   import { validateEnv } from './lib/envValidator.js';
   const env = validateEnv();
   ```

**Acceptance Criteria:**
- [ ] Missing critical env var stops startup
- [ ] Startup shows which vars are configured

---

### **PHASE 4: TESTING EXPANSION (Week 3-4)**
**Goal:** 80%+code coverage with comprehensive test suites

#### Phase 4A: Edge Case & Security Testing
**Status:** 1/10 | **Target:** 10/10

**Tests to Add:**

1. **RBAC/Permission Testing**
   - [ ] Viewer cannot delete bots
   - [ ] Member cannot invite other members
   - [ ] Non-member cannot access workspace
   - [ ] User cannot access another user's workspace

2. **Data Isolation Testing**
   - [ ] Bot A cannot access Bot B's knowledge base
   - [ ] Workspace A's leads not visible to Workspace B
   - [ ] RAG searches only within bot's knowledge
   - [ ] Conversations scoped by workspace

3. **Rate Limit Testing**
   - [ ] Auth endpoint: > 10 requests/min rejected
   - [ ] Message endpoint: > 30 requests/min rejected
   - [ ] Webhook endpoint: > 100 requests/min rejected
   - [ ] Rate limit headers included in response

4. **Input Validation Testing**
   - [ ] XSS payloads sanitized
   - [ ] SQL injection attempts prevented
   - [ ] Oversized payloads rejected (> 50KB)
   - [ ] Invalid UUIDs rejected

5. **Error Handling Testing**
   - [ ] 500 errors don't leak stack traces
   - [ ] 401 errors for missing JWT
   - [ ] 403 errors for insufficient role
   - [ ] 404 errors for missing resources
   - [ ] Validation errors formatted correctly

6. **Webhook Testing**
   - [ ] Valid WhatsApp webhook processed
   - [ ] Invalid signature rejected
   - [ ] Duplicate webhooks deduplicated
   - [ ] 24-hour window enforced
   - [ ] Opt-out messages handled

7. **AI Service Testing**
   - [ ] OpenRouter API error (429) handled gracefully
   - [ ] Empty LLM response handled
   - [ ] Intent classifier with ambiguous input
   - [ ] RAG with no matching context
   - [ ] Lead scoring edge cases (0 signals, max signals)

8. **Worker Testing**
   - [ ] Knowledge document successfully processed
   - [ ] Duplicate document hash detected
   - [ ] Failed document marked as failed with error
   - [ ] Automation action executed with correct payload
   - [ ] Worker retries on transient failures

**Acceptance Criteria:**
- [ ] All edge case tests passing
- [ ] Security tests validate mitigations
- [ ] Code coverage report shows `coverage/index.html`

---

#### Phase 4B: Load Testing
**Status:** 0/10 | **Target:** 10/10

**Tech:** `k6` for load testing

**Deliverables:**

1. **Install k6:**
   ```bash
   npm install --save-dev k6
   ```

2. **Create load test:**
   ```
   server/tests/load/api.load.test.js
   ```

3. **Basic load test:**
   ```javascript
   import http from 'k6/http';
   import { check, sleep } from 'k6';
   
   export const options = {
     vus: 10,            // 10 virtual users
     duration: '30s',    // 30 second test
     thresholds: {
       http_req_duration: ['p(95)<500'], // 95% requests < 500ms
       http_req_failed: ['rate<0.1'],    // Error rate < 10%
     },
   };
   
   export default function() {
     const url = 'http://localhost:5000';
     
     // Test health check
     let res = http.get(`${url}/health`);
     check(res, {
       'health check 200': (r) => r.status === 200,
     });
     
     sleep(1);
   }
   ```

4. **Spike test:**
   ```javascript
   // Sudden spike of 100 VUs for 10s
   export const options = {
     stages: [
       { duration: '2m', target: 10 },  // Ramp up
       { duration: '10s', target: 100 }, // Spike
       { duration: '2m', target: 10 },  // Ramp down
     ],
   };
   ```

5. **Tasks:**
   - [ ] Create `server/tests/load/api.load.test.js`
   - [ ] Run: `k6 run server/tests/load/api.load.test.js`
   - [ ] Verify API sustains 100 RPS
   - [ ] Verify rate limiters work under load
   - [ ] Document baseline performance

**Acceptance Criteria:**
- [ ] API handles 100 VUs without crashing
- [ ] 95% latency < 500ms
- [ ] Error rate < 10%

---

### **PHASE 5: DEPLOYMENT & CI/CD (Week 4)**
**Goal:** Automated, zero-downtime deployments

#### Phase 5A: Docker & Container Setup
**Status:** 0/10 | **Target:** 10/10

**Deliverables:**

1. **Create Dockerfile**
   ```
   Dockerfile                  # Backend
   client/Dockerfile           # Frontend (if deploying separately)
   docker-compose.yml          # Local dev
   ```

2. **Dockerfile**
   ```dockerfile
   # Multi-stage build
   FROM node:20-alpine AS builder
   WORKDIR /app
   COPY package*.json ./
   RUN npm ci --only=production
   
   # Runtime
   FROM node:20-alpine
   WORKDIR /app
   
   # Health check
   HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
     CMD node -e "require('http').get('http://localhost:5000/health', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})"
   
   COPY --from=builder /app/node_modules ./node_modules
   COPY . .
   
   ENV NODE_ENV=production
   EXPOSE 5000
   
   CMD ["node", "index.js"]
   ```

3. **.dockerignore**
   ```
   node_modules/
   npm-debug.log
   .git
   .gitignore
   tests/
   coverage/
   .env
   .env.local
   .DS_Store
   ```

4. **docker-compose.yml** (for local dev)
   ```yaml
   version: '3.8'
   
   services:
     api:
       build: .
       ports:
         - "5000:5000"
       environment:
         NODE_ENV: development
         SUPABASE_URL: ${SUPABASE_URL}
         SUPABASE_KEY: ${SUPABASE_KEY}
         OPENROUTER_API_KEY: ${OPENROUTER_API_KEY}
       depends_on:
         - redis
       volumes:
         - .:/app
         - /app/node_modules
     
     redis:
       image: redis:7-alpine
       ports:
         - "6379:6379"
   
     db:
       image: postgres:15-alpine
       environment:
         POSTGRES_USER: postgres
         POSTGRES_PASSWORD: postgres
         POSTGRES_DB: velora
       ports:
         - "5432:5432"
   ```

5. **Tasks:**
   - [ ] Create `Dockerfile` (multi-stage)
   - [ ] Create `.dockerignore`
   - [ ] Create `docker-compose.yml`
   - [ ] Test locally: `docker-compose up`
   - [ ] Test health check: `curl http://localhost:5000/health`
   - [ ] Push to Docker Hub / private registry

**Acceptance Criteria:**
- [ ] Docker image builds successfully
- [ ] Container starts and responds to health checks
- [ ] `docker-compose up` runs full stack locally

---

#### Phase 5B: GitHub Actions CI/CD
**Status:** 0/10 | **Target:** 10/10

**Deliverables:**

1. **CI Pipeline** (on PR)
   ```
   .github/workflows/ci.yml    # New file
   ```

2. **.github/workflows/ci.yml**
   ```yaml
   name: CI
   
   on:
     pull_request:
       branches: [main]
   
   jobs:
     test:
       runs-on: ubuntu-latest
       services:
         postgres:
           image: postgres:15-alpine
           env:
             POSTGRES_PASSWORD: postgres
           options: >-
             --health-cmd pg_isready
             --health-interval 10s
             --health-timeout 5s
             --health-retries 5
           ports:
             - 5432:5432
     
       steps:
         - uses: actions/checkout@v4
         
         - uses: actions/setup-node@v4
           with:
             node-version: '20'
             cache: 'npm'
         
         - run: npm ci
         
         - run: npm run lint
         
         - run: npm run test:coverage
         
         - name: Upload coverage
           uses: codecov/codecov-action@v3
           with:
             files: ./coverage/coverage-final.json
         
         - name: Build
           run: npm run build
         
         - name: Check Docker build
           run: docker build -t velora:test .
   ```

3. **CD Pipeline** (on merge to main)
   ```
   .github/workflows/cd.yml    # New file
   ```

4. **.github/workflows/cd.yml**
   ```yaml
   name: CD
   
   on:
     push:
       branches: [main]
   
   jobs:
     build-and-deploy:
       runs-on: ubuntu-latest
       steps:
         - uses: actions/checkout@v4
         
         - name: Build Docker image
           run: docker build -t velora:${{ github.sha }} .
         
         - name: Push to registry
           run: |
             echo ${{ secrets.DOCKER_PASSWORD }} | docker login -u ${{ secrets.DOCKER_USERNAME }} --password-stdin
             docker tag velora:${{ github.sha }} ${{ secrets.DOCKER_REGISTRY }}/velora:latest
             docker push ${{ secrets.DOCKER_REGISTRY }}/velora:latest
         
         - name: Deploy to production
           run: |
             # Deploy using Oracle Cloud (example)
             ssh -i ~/.ssh/oracle_key ${{ secrets.ORACLE_USER }}@${{ secrets.ORACLE_HOST }} \
               "cd ${{ secrets.ORACLE_APP_DIR }} && git pull && docker compose up -d --build"
   ```

5. **Tasks:**
   - [ ] Create `.github/workflows/ci.yml`
   - [ ] Create `.github/workflows/cd.yml`
    - [ ] Add GitHub secrets: `DOCKER_USERNAME`, `DOCKER_PASSWORD`, `DOCKER_REGISTRY`, `ORACLE_HOST`, `ORACLE_USER`, `ORACLE_SSH_PRIVATE_KEY`, `ORACLE_APP_DIR`, `ORACLE_ENV_FILE` (optional)
   - [ ] Test: Push to PR branch, verify CI runs
   - [ ] Test: Merge to main, verify CD deploys

**Acceptance Criteria:**
- [ ] CI runs on every PR
- [ ] All checks must pass before merge
- [ ] CD automatically deploys on merge to main
- [ ] New version tagged and pushed

---

#### Phase 5C: Deployment Strategy
**Status:** 0/10 | **Target:** 10/10

**Deliverables:**

1. **Create deployment guide**
   ```
   docs/DEPLOYMENT.md          # New file
   ```

2. **docs/DEPLOYMENT.md**
   ```markdown
   # Deployment Guide
   
   ## Pre-Deployment Checklist
   - [ ] All tests passing (100% required for main branch)
   - [ ] Code reviewed by 2+ team members
   - [ ] Database migrations tested locally
   - [ ] Environment variables configured
   - [ ] Sentry project created and DSN set
   
   ## Deployment Process
   
   ### Blue-Green Deployment
   1. Start new version (green) alongside old (blue)
   2. Run smoke tests on green
   3. Cut over traffic to green
   4. Keep blue running for quick rollback
   
   ### Zero-Downtime Migration
   1. Add new column/table while preserving old
   2. Dual-write to new and old
   3. Backfill old data
   4. Switch to read from new
   5. Remove old column after 24h (rollback window)
   
   ## Rollback Procedure
   1. Identify issue in Sentry/logs
  2. Run: `docker compose down && docker compose up -d` (on Oracle VM)
   3. Previous version auto-serves traffic
   
   ## Post-Deployment
   - [ ] Health checks passing
   - [ ] Error rate normal (<0.1%)
   - [ ] Response times normal (<500ms p95)
   - [ ] No alerts in Sentry
   ```

3. **Create Makefile for easy deployment**
   ```
   Makefile                    # New file
   ```

4. **Makefile**
   ```makefile
   .PHONY: deploy deploy-staging test lint build
   
   deploy:
       @echo "🚀 Deploying to production..."
       git push origin main
       # CD pipeline takes over
   
   deploy-staging:
       @echo "🚀 Deploying to staging..."
       git push origin staging
   
   test:
       npm run test:coverage
   
   lint:
       npm run lint
   
   build:
       docker build -t velora:latest .
   
   smoke-test:
       npm run test -- server/tests/smoke.js
   ```

5. **Tasks:**
   - [ ] Create `docs/DEPLOYMENT.md`
   - [ ] Create `Makefile`
   - [ ] Document rollback procedure
   - [ ] Create runbooks for common incidents
   - [ ] Test deployment to staging environment

**Acceptance Criteria:**
- [ ] Documented deployment procedure
- [ ] Zero-downtime deployment possible
- [ ] Rollback procedure tested and working

---

### **PHASE 6: PERFORMANCE OPTIMIZATION (Week 5)**
**Goal:** Fast, efficient, scalable

#### Phase 6A: Caching Strategy
**Status:** 3/10 | **Target:** 10/10

**Deliverables:**

1. **Cache embeddings to avoid recomputation**
   ```
   server/services/embedding/cache.js  # New file
   ```

2. **Implement Redis caching:**
   ```javascript
   // Cache user's workspace for 1 hour
   export async function getWorkspaceWithCache(workspaceId) {
     const cached = await redis.get(`workspace:${workspaceId}`);
     if (cached) return JSON.parse(cached);
     
     const data = await supabaseAdmin.from('workspaces').select('*').eq('id', workspaceId).single();
     await redis.setex(`workspace:${workspaceId}`, 3600, JSON.stringify(data));
     return data;
   }
   ```

3. **Cache RAG context for repeated queries:**
   ```javascript
   // In services/ai/rag.js
   const cacheKey = `rag:${botId}:${hashMessage(message)}`;
   const cached = await redis.get(cacheKey);
   if (cached) return JSON.parse(cached);
   
   // ... perform RAG
   
   await redis.setex(cacheKey, 300, JSON.stringify(result)); // Cache 5 min
   ```

4. **Tasks:**
   - [ ] Create `server/services/embedding/cache.js`
   - [ ] Cache workspace data (1 hour)
   - [ ] Cache bot configurations (1 hour)
   - [ ] Cache RAG results (5 minutes)
   - [ ] Add cache invalidation on updates
   - [ ] Monitor cache hit rate

**Acceptance Criteria:**
- [ ] Repeated RAG queries return cached results
- [ ] Cache invalidated on updates
- [ ] Response times < 200ms for cached results

---

#### Phase 6B: Database Query Optimization
**Status:** 6/10 | **Target:** 10/10

**Tasks:**

1. **Fix N+1 queries**
   - [ ] In `routes/bots.js` (verify ownership, then fetch)
   - [ ] In `routes/knowledge.js` (similar pattern)
   - [ ] Combine into single query when possible

2. **Add missing indexes**
   ```sql
   -- In migrations
   CREATE INDEX idx_messages_conversation ON messages(conversation_id, created_at DESC);
   CREATE INDEX idx_leads_workspace ON leads(workspace_id, score DESC);
   CREATE INDEX idx_embeddings_bot ON embeddings(bot_id);
   CREATE INDEX idx_conversations_workspace ON conversations(workspace_id, last_message_at DESC);
   ```

3. **Implement query pagination properly**
   - [ ] Add offset/limit validation
   - [ ] Add max page size (1000)
   - [ ] Return total count for UI

4. **Add connection pooling**
   ```javascript
   // In supabaseClient.js
   // Supabase handles pooling automatically, but ensure pool size
   // Max connections: 100 (default is sufficient)
   ```

**Acceptance Criteria:**
- [ ] No N+1 queries detected
- [ ] Slow query log empty
- [ ] All indexes present in production

---

#### Phase 6C: API Response Optimization
**Status:** 6/10 | **Target:** 10/10

**Tasks:**

1. **Implement response compression**
   ```bash
   npm install compression
   ```

2. **Add gzip compression to app.js:**
   ```javascript
   import compression from 'compression';
   app.use(compression()); // Must be early
   ```

3. **Optimize response payloads**
   - [ ] Only return necessary fields (don't send `*`)
   - [ ] Implement sparse fieldsets: `?fields=id,name,email`
   - [ ] Paginate large lists (default 20, max 100)

4. **Example optimization:**
   ```javascript
   // ❌ Before: Returns everything
   const { data: bots } = await supabase.from('bots').select('*');
   
   // ✅ After: Only needed fields
   const { data: bots } = await supabase
     .from('bots')
     .select('id, name, is_active, created_at')
     .limit(20);
   ```

**Acceptance Criteria:**
- [ ] Response sizes < 100KB
- [ ] Gzip compression enabled
- [ ] Paginated responses working

---

### **PHASE 7: OPERATIONAL READINESS (Week 5-6)**
**Goal:** Ready to run production 24/7

#### Phase 7A: Runbooks & Incident Response
**Status:** 0/10 | **Target:** 10/10

**Deliverables:**

Create incident response playbooks:

```
docs/runbooks/
├── COMMON_INCIDENTS.md
├── DATABASE_DOWN.md
├── API_DEGRADATION.md
├── REDIS_DOWN.md
├── OUT_OF_MEMORY.md
└── SECURITY_BREACH.md
```

**docs/runbooks/COMMON_INCIDENTS.md**
```markdown
# Common Incidents & Responses

## High Error Rate (> 1% 5xx errors)

### Detection
- Sentry shows > 100 errors in 5 minutes
- CloudFlare shows > 5% 5xx responses

### Steps
1. Check `/health/ready` — Is system healthy?
2. Check logs: `tail -f ` to see error pattern
3. Check if database is accessible
4. Check if Redis is available
5. Check external API status (OpenRouter, Supabase)

### Remediation
- Restart deployment: `docker compose down && docker compose up -d` (on Oracle VM)
- Or manual scale down/up if auto-restart fails

## Slow Response Times (p95 > 2s)

### Detection
- Sentry performance monitoring shows high latency

### Investigation
1. Check database:
   ```sql
   SELECT query, mean_exec_time FROM pg_stat_statements 
   ORDER BY mean_exec_time DESC LIMIT 10;
   ```
2. Check if rate limiting is blocking traffic
3. Check if specific endpoint is slow

### Fix
- Kill slow queries: `SELECT pg_cancel_backend(pid)`
- Restart service if necessary
- Check for missing indexes

## Out of Memory

### Detection
- Container killed by OOM
- Logs show "JavaScript heap out of memory"

### Fix
1. Restart: `docker compose down && docker compose up -d` (on Oracle VM)
2. Analyze: `--inspect` flag to profile
3. Check for memory leaks in workers
4. Increase container memory allocation
```

1. **Tasks:**
   - [ ] Create `docs/runbooks/COMMON_INCIDENTS.md`
   - [ ] Create `docs/runbooks/DATABASE_DOWN.md`
   - [ ] Create `docs/runbooks/REDIS_DOWN.md`
   - [ ] Create `docs/runbooks/SECURITY_BREACH.md`
   - [ ] Add troubleshooting section to README

**Acceptance Criteria:**
- [ ] Team reads and understands runbooks
- [ ] Runbooks tested in staging

---

#### Phase 7B: Monitoring & Alerting
**Status:** 3/10 | **Target:** 10/10

**Deliverables:**

1. **Create monitoring dashboard** (example: Grafana)
   ```
   docs/MONITORING.md
   ```

2. **Set up Sentry alerts:**
   - Alert on 404 > 5% (might indicate bug)
   - Alert on 500 errors (anything unusual)
   - Alert on performance regression (p95 > 1s)
   - Alert on new error type

3. **Set up uptime monitoring:**
   - Use `https://healthchecks.io` or similar
   - Check `/health` endpoint every 5 minutes
   - Alert if health check fails

4. **Create oncall rotation:**
   - Primary: First responder
   - Secondary: Backup
   - Rotation: Weekly

5. **Tasks:**
   - [ ] Configure Sentry alerts
   - [ ] Set up uptime monitoring
   - [ ] Create monitoring dashboard doc
   - [ ] Establish oncall rotation

**Acceptance Criteria:**
- [ ] Alerts configured in Sentry
- [ ] Uptime checker running
- [ ] Oncall has runbooks

---

#### Phase 7C: Backup & Disaster Recovery
**Status:** 0/10 | **Target:** 10/10

**Deliverables:**

1. **Enable Supabase automated backups**
   - Supabase includes point-in-time recovery (PITR)
   - Retention: 7 days
   - Document recovery procedure

2. **Create disaster recovery doc**
   ```
   docs/DISASTER_RECOVERY.md
   ```

3. **docs/DISASTER_RECOVERY.md**
   ```markdown
   # Disaster Recovery Plan
   
   ## Database Recovery
   
   ### Full Database Loss
   1. In Supabase console: Projects → Backups
   2. Select restore point (within last 7 days)
   3. Click "Restore"
   4. Run migrations to ensure schema consistent
   5. Verify data healthy
   
   ### Data Corruption
   1. Don't immediately restore (might restore corrupted data)
   2. Identify where corruption started
   3. Restore to point-in-time before corruption
   4. Replay transactions since then
   
   ## Service Recovery
   
   ### Complete Outage
  1. Check infrastructure alerts (Oracle Cloud, Vercel, Cloudflare)
  2. Restart deployment: `docker compose restart` (on Oracle VM)
  3. If persists, redeploy from main: `git pull && docker compose up -d --build` (on Oracle VM)
   
   ### Partial Outage (some endpoints slow)
   1. Scale horizontally: Add more replicas
   2. If still slow, check database locks
   3. Kill long-running queries if necessary
   
   ## Testing DR
   - Monthly: Restore backup to staging, verify
   - Quarterly: Full failover test
   ```

4. **Tasks:**
   - [ ] Document Supabase backup procedure
   - [ ] Test restore from backup (do this monthly)
   - [ ] Document failover procedure
   - [ ] Create RTO/RPO targets

**Acceptance Criteria:**
- [ ] Backup strategy documented
- [ ] Recovery tested and working
- [ ] RTO < 1 hour
   - [ ] RPO < 1 hour

---

### **PHASE 8: DOCUMENTATION & POLISH (Week 6)**
**Goal:** Complete, producible documentation

#### Phase 8A: API Documentation (OpenAPI/Swagger)
**Status:** 3/10 | **Target:** 10/10

**Tech:** `swagger-jsdoc` + `swagger-ui-express`

**Deliverables:**

1. **Install dependencies:**
   ```bash
   npm install swagger-jsdoc swagger-ui-express
   ```

2. **Create swagger configuration:**
   ```
   server/lib/swagger.js       # New file
   ```

3. **server/lib/swagger.js**
   ```javascript
   import swaggerJsdoc from 'swagger-jsdoc';
   import swaggerUi from 'swagger-ui-express';
   
   const options = {
     definition: {
       openapi: '3.0.0',
       info: {
         title: 'Velora API',
         version: '2.0.0',
         description: 'WhatsApp AI Sales Agent SaaS',
       },
       servers: [
         {
           url: 'http://localhost:5000',
           description: 'Development',
         },
         {
           url: 'https://api.velora.app',
           description: 'Production',
         },
       ],
       components: {
         securitySchemes: {
           bearerAuth: {
             type: 'http',
             scheme: 'bearer',
           },
           botApiKey: {
             type: 'apiKey',
             in: 'header',
             name: 'x-bot-api-key',
           },
         },
       },
     },
     apis: ['./routes/*.js', './middleware/*.js'],
   };
   
   export const swaggerSpec = swaggerJsdoc(options);
   export const swaggerMiddleware = swaggerUi.serve;
   export const swaggerSetup = swaggerUi.setup(swaggerSpec);
   ```

4. **Add Swagger UI to app.js:**
   ```javascript
   import { swaggerMiddleware, swaggerSetup } from './lib/swagger.js';
   
   app.use('/api-docs', swaggerMiddleware, swaggerSetup);
   ```

5. **Add JSDoc comments to routes:**
   ```javascript
   /**
    * @swagger
    * /api/bots:
    *   post:
    *     summary: Create a new bot
    *     tags: [Bots]
    *     security:
    *       - bearerAuth: []
    *     requestBody:
    *       required: true
    *       content:
    *         application/json:
    *           schema:
    *             $ref: '#/components/schemas/CreateBot'
    *     responses:
    *       201:
    *         description: Bot created successfully
    *         content:
    *           application/json:
    *             schema:
    *               $ref: '#/components/schemas/Bot'
    */
   router.post('/', verifyJWT, requireWorkspace, validateBody(CreateBotSchema), async (req, res, next) => {
     // ...
   });
   ```

6. **Tasks:**
   - [ ] Create `server/lib/swagger.js`
   - [ ] Mount Swagger UI in `app.js`
   - [ ] Add JSDoc comments to all 10 routes
   - [ ] Define all Zod schemas in Swagger
   - [ ] Test: Visit `http://localhost:5000/api-docs`

**Acceptance Criteria:**
- [ ] Swagger UI renders all endpoints
- [ ] Try-it-out button works
- [ ] Schema documentation complete

---

#### Phase 8B: README & Getting Started
**Status:** 2/10 | **Target:** 10/10

**Deliverables:**

Create comprehensive README:

```markdown
# Velora — WhatsApp AI Sales Agent SaaS

**Production-grade platform for autonomous customer engagement via WhatsApp.**

- 🤖 AI-powered intent classification & lead scoring
- 🔗 RAG-based knowledge retrieval with pgvector
- 📊 Real-time analytics & automation workflows
- 🌐 Multi-tenant with workspace isolation
- 🔐 Enterprise-grade security & compliance

---

## Quick Start

### Prerequisites
- Node.js 20+
- PostgreSQL 15+ (Supabase)
- Redis (for BullMQ)

### Local Development

\`\`\`bash
# Clone
git clone https://github.com/Rayed-Hasan/velora.git

# Setup backend
cd server
npm install
cp .env.example .env
npm run dev

# Setup frontend (separate terminal)
cd client
npm install
npm run dev
\`\`\`

Visit `http://localhost:5173` — you should see the app.

### First Run
1. Sign up at `http://localhost:5173/signup`
2. Create a workspace
3. Create a bot
4. Upload knowledge documents
5. Get bot API key for widget integration

---

## Architecture

- **Backend:** Express.js + Node.js, PostgreSQL + pgvector
- **Frontend:** React 19 + Vite + Tailwind CSS
- **AI:** OpenRouter (LLM) + OpenAI Embeddings + pgvector (RAG)
- **Async:** BullMQ + Redis for background jobs
- **Database:** Supabase (managed PostgreSQL + Auth)

See full architecture: [docs/ARCHITECTURE.md](./ARCHITECTURE.md)

---

## API Documentation

**Swagger UI:** `http://localhost:5000/api-docs`

All endpoints documented with request/response examples.

### Authentication

Protected endpoints require:
```
Authorization: Bearer <jwt_token>
X-Workspace-ID: <workspace_id>
```

Public widget endpoint requires:
```
X-Bot-API-Key: <bot_api_key>
```

---

## Testing

\`\`\`bash
npm test                    # Run all tests
npm run test:watch         # Watch mode
npm run test:coverage      # Coverage report
npm run test:integration   # Integration tests only
\`\`\`

**Target: 80%+ code coverage**

---

## Deployment

### Docker
\`\`\`bash
docker build -t velora:latest .
docker run -p 5000:5000 --env-file .env velora:latest
\`\`\`

### To Production (Oracle Cloud + Vercel)
1. Push to `main` branch
2. CI/CD pipeline runs tests
3. Docker image built and pushed
4. Auto-deployed to production
5. Smoke tests verify deployment

See: [docs/DEPLOYMENT.md](./DEPLOYMENT.md)

---

## Monitoring

- **Logs:** Structured JSON logs (Pino)
- **Errors:** Sentry integration
- **Uptime:** Healthchecks.io
- **Performance:** Custom metrics + Sentry APM
- **Dashboard:** Check `/health/metrics` (internal only)

---

## Common Operations

### Rotating Bot API Key
\`\`\`bash
POST /api/bots/{botId}/rotate-keys
Authorization: Bearer <token>
X-Workspace-ID: <workspace_id>
\`\`\`

### Uploading Knowledge
\`\`\`bash
POST /api/knowledge/upload
- PDF, DOCX, TXT, CSV, Markdown

POST /api/knowledge/url
- Scrape and index webpage

POST /api/knowledge/faq
- Quick Q&A pairs
\`\`\`

### Running Smoke Tests
\`\`\`bash
npm run test -- server/tests/smoke.js
\`\`\`

---

## Troubleshooting

- **"Database connection failed"** → Check SUPABASE_URL and SUPABASE_KEY
- **"Redis connection failed"** → Check REDIS_URL (optional in dev)
- **"OpenRouter API error"** → Check OPENROUTER_API_KEY and rate limits
- **"Knowledge base empty"** → Documents may still be processing (async with BullMQ)

See full runbooks: [docs/RUNBOOKS/](./docs/runbooks/)

---

## Tech Stack

| Layer | Tech |
|-------|------|
| **Frontend** | React 19, Vite, TailwindCSS, Zustand, TanStack Query |
| **Backend** | Express.js, Node.js, Supabase SDK |
| **Database** | PostgreSQL 15 + pgvector |
| **AI** | OpenRouter API, OpenAI Embeddings, LLaMA-70B |
| **Async** | BullMQ + Redis |
| **Testing** | Vitest, Supertest, @testing-library |
| **Monitoring** | Sentry, Pino, Custom metrics |
| **Deployment** | Docker, GitHub Actions, Oracle Cloud + Vercel |

---

## Contributing

1. Create feature branch: `git checkout -b feature/your-feature`
2. Make changes + write tests
3. Submit PR (tests must pass)
4. After merge, auto-deployed to production

---

## Security

- 🔐 Row-level security (RLS) policies
- 🔑 JWT + API key authentication
- 🛡️ Webhook signature verification (HMAC-SHA256)
- ⚠️ Rate limiting on auth endpoints (10 req/min)
- 🚨 Input sanitization against XSS/injection
- 📋 Audit logs for API key rotations

See security policy: [SECURITY.md](./SECURITY.md)

---

## License

ISC

---

## Support

- 📖 [Full Documentation](./docs/)
- 🐛 [GitHub Issues](https://github.com/Rayed-Hasan/velora/issues)
- 💬 [Discussions](https://github.com/Rayed-Hasan/velora/discussions)
```

1. **Tasks:**
   - [ ] Create comprehensive README.md
   - [ ] Add quick start section
   - [ ] Document architecture
   - [ ] Document API endpoints (link to Swagger)
   - [ ] Add deployment instructions
   - [ ] Add troubleshooting section
   - [ ] Add tech stack table

**Acceptance Criteria:**
- [ ] README is readable and complete
- [ ] All major topics covered
- [ ] External links working

---

#### Phase 8C: Code Comments & Type Safety
**Status:** 6/10 | **Target:** 10/10

**Tasks:**

1. **Add JSDoc comments to complex functions**
   ```javascript
   /**
    * Runs the full RAG pipeline with optional strategy injection.
    *
    * @param {Object} params
    * @param {string} params.message - User's message
    * @param {string} params.botId - Bot ID for scoping
    * @param {string} params.personaPrompt - System persona
    * @param {Array} params.conversationHistory - Prior messages
    * @param {string} params.strategyPrompt - Optional sales strategy
    * @returns {Promise<{reply: string, context: Array}>}
    */
   export async function ragQuery(params) {
     // ...
   }
   ```

2. **Add TypeScript type hints** (optional but recommended)
   ```javascript
   /**
    * @typedef {Object} RAGResult
    * @property {string} reply
    * @property {Array<{content: string, similarity: number}>} context
    */
   
   /** @returns {Promise<RAGResult>} */
   export async function ragQuery(params) {
     // ...
   }
   ```

3. **Tasks:**
   - [ ] Add JSDoc to all service functions
   - [ ] Add JSDoc to complex middleware
   - [ ] Add type hints to hook functions
   - [ ] Remove unhelpful comments (code should be self-documenting)

**Acceptance Criteria:**
- [ ] All public functions documented
- [ ] Complex logic explained
- [ ] No outdated comments

---

### **PHASE 9: FINAL VALIDATION & QA (Week 6)**
**Goal:** Verify 10/10 on all 12 areas

#### Phase 9A: Checklist Verification
**Status:** | **Target:** 10/10 each

Create `PRODUCTION_CHECKLIST.md`:

```markdown
# Production Readiness Checklist

## 1. Code Architecture (Target: 10/10)
- [ ] No circular dependencies
- [ ] Middleware hierarchy correct
- [ ] Error handling comprehensive
- [ ] All secrets in env vars
- [ ] Request correlation IDs in logs

## 2. Testing (Target: 10/10)
- [ ] Unit test coverage ≥ 90% for services
- [ ] Integration tests for all 10 routes
- [ ] E2E tests for 3 critical flows
- [ ] Edge case tests (RBAC, data isolation, rate limiting)
- [ ] Security tests passing
- [ ] All tests pass: `npm test`
- [ ] Code coverage report generated

## 3. Security (Target: 10/10)
- [ ] XSS payloads sanitized
- [ ] Prompt injection prevented
- [ ] Webhook signatures verified
- [ ] Rate limits enforced
- [ ] RBAC enforced
- [ ] Multi-tenant isolation verified
- [ ] API key rotation implemented
- [ ] Audit logs created

## 4. Dependencies (Target: 10/10)
- [ ] Express downgraded to 4.18.2
- [ ] npm audit returns 0 vulnerabilities
- [ ] All packages latest stable versions
- [ ] No experimental packages in use

## 5. Logging (Target: 10/10)
- [ ] Pino logging configured
- [ ] All console.log replaced
- [ ] Request IDs in all logs
- [ ] Error stack traces included
- [ ] Structured JSON logs
- [ ] Performance metrics logged

## 6. Health Checks (Target: 10/10)
- [ ] /health endpoint responds
- [ ] /health/ready checks database
- [ ] /health/live responds quickly
- [ ] Docker HEALTHCHECK configured
- [ ] Load balancer integrated

## 7. Error Tracking (Target: 10/10)
- [ ] Sentry DSN configured
- [ ] Errors sent to Sentry
- [ ] Performance monitoring active
- [ ] Alerts configured

## 8. Performance (Target: 10/10)
- [ ] p95 latency < 500ms
- [ ] RAG caching implemented
- [ ] Database queries optimized
- [ ] No N+1 queries detected
- [ ] Compression enabled
- [ ] Load test passed (100 VUs)

## 9. Deployment (Target: 10/10)
- [ ] Dockerfile created + tested
- [ ] docker-compose.yml working
- [ ] GitHub Actions CI/CD pipeline working
- [ ] Zero-downtime deployment strategy
- [ ] Rollback procedure tested

## 10. Monitoring & Runbooks (Target: 10/10)
- [ ] Monitoring dashboard created
- [ ] Runbooks for common incidents
- [ ] Disaster recovery plan
- [ ] Oncall rotation established
- [ ] Backup strategy documented and tested

## 11. Documentation (Target: 10/10)
- [ ] API documentation (Swagger) complete
- [ ] README comprehensive
- [ ] Architecture diagram clear
- [ ] Deployment guide complete
- [ ] Runbooks comprehensive
- [ ] Getting started guide clear

## 12. Code Quality (Target: 10/10)
- [ ] All eslint rules passing
- [ ] JSDoc comments on public APIs
- [ ] No console.log statements (except startup)
- [ ] No debug code left
- [ ] Formatted with Prettier
- [ ] No TODO comments without issues

---

## Pre-Launch Verification

Before deploying to production:

1. **Performance Test**
   ```bash
   k6 run server/tests/load/api.load.test.js
   # Verify: 95% latency < 500ms, error rate < 10%
   ```

2. **Security Scan**
   ```bash
   npm audit
   # Must be: 0 vulnerabilities
   ```

3. **Test Coverage**
   ```bash
   npm run test:coverage
   # Must be: ≥ 80% overall, ≥ 90% for critical paths
   ```

4. **Smoke Tests**
   ```bash
   npm test -- server/tests/smoke.js
   # All 8 checks must pass
   ```

5. **E2E Flow Test**
   - [ ] Signup flow works
   - [ ] Create bot and upload knowledge
   - [ ] Send test message via widget
   - [ ] Receive AI response
   - [ ] Check logs for errors

## Launch Decision

**Go/No-Go Criteria:**
- ALL tests passing ✅
- NO critical vulnerabilities ✅
- Coverage ≥ 80% ✅
- Performance acceptable ✅
- All runbooks reviewed ✅
- Oncall ready ✅

**Decision:** ✅ GO / ❌ NO-GO
```

1. **Tasks:**
   - [ ] Create `PRODUCTION_CHECKLIST.md`
   - [ ] Go through every item
   - [ ] Mark complete with commit
   - [ ] Sign-off from team lead

**Acceptance Criteria:**
- [ ] All 12 items verified at 10/10
- [ ] Checklist paper-signature or email confirmation

---

#### Phase 9B: Staging Deploy & Validation
**Status:** | **Target:** Pass validation

**Tasks:**
- [ ] Deploy to staging environment
- [ ] Run full smoke test suite
- [ ] Run load tests on staging
- [ ] Test incident response procedures (kill database, verify alerts)
- [ ] Test rollback procedure
- [ ] Team review & sign-off

---

## 📊 FINAL SCORECARD

After completing all phases, verify:

| Area | Current | Target | Final | Status |
|------|---------|--------|-------|--------|
| Architecture | 8.5 | 10 | ? | 🔍 |
| Testing | 1 | 10 | ? | 🔍 |
| Security | 7 | 10 | ? | 🔍 |
| Dependencies | 5 | 10 | ? | 🔍 |
| Logging | 1 | 10 | ? | 🔍 |
| Health Checks | 3 | 10 | ? | 🔍 |
| Error Tracking | 0 | 10 | ? | 🔍 |
| Performance | 6 | 10 | ? | 🔍 |
| Deployment | 0 | 10 | ? | 🔍 |
| Monitoring | 3 | 10 | ? | 🔍 |
| Documentation | 6 | 10 | ? | 🔍 |
| Code Quality | 7.5 | 10 | ? | 🔍 |
| **AVERAGE** | **4.1/10** | **10/10** | **?** | **🎯** |

---

## 🎯 SUCCESS CRITERIA

✅ **You're done when:**
1. All tests passing: `npm test` returns 0 failures
2. No vulnerabilities: `npm audit` returns 0 issues
3. Coverage ≥ 80%: `npm run test:coverage` shows green
4. All health checks working: `curl http://localhost:5000/health/*`
5. Swagger UI renders: `http://localhost:5000/api-docs`
6. Docker builds: `docker build -t velora:test .`
7. CI/CD passes on PR
8. Staging deploy successful
9. All runbooks tested
10. Team sign-off on checklist

---

## 📝 EXECUTION NOTES FOR CLI AGENT

**Total Effort:** 6 weeks (if working ~8 hours/day)

**Recommended Approach:**
1. Phase 1 (Critical): 2 weeks — Blocker issues only (tests, logging, deps)
2. Phase 2-3 (Hardening): 1 week — Security & monitoring
3. Phase 4-5 (Scaling): 1 week — Testing expansion & deployment
4. Phase 6-8 (Polish): 1 week — Performance, docs, runbooks
5. Phase 9 (Validation): 1 week — QA & verification

**Parallel Work:**
- While Phase 1A (tests) runs, work on Phase 1B (dependencies)
- While Phase 2 (monitoring) runs, start Phase 3 (security)
- Never skip testing—it's the foundation

**Daily Standup Template:**
- Phase/Task: [X/9] [Task name]
- Completed: [List commits/PRs]
- Blockers: [Any issues?]
- Status: [On track / Delayed / At risk]

---

## 🚀 NEXT STEP

**Agent: Ready to execute?**

Start with **Phase 1A (Testing Infrastructure)**.

```bash
npm install --save-dev vitest @vitest/ui supertest happy-dom @testing-library/react c8
```

Create test file structure and then proceed to write the first 5 unit tests.
```
