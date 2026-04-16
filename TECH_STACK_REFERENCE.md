# 📦 VELORA PRODUCTION — TECH STACK & QUICK REFERENCE

## Complete Technology Requirements

### Core Dependencies to Install

```bash
# Backend - Testing (NEW)
npm install --save-dev \
  vitest@^0.34.0 \
  @vitest/ui \
  supertest \
  @testing-library/react \
  @testing-library/jest-dom \
  happy-dom \
  c8

# Backend - Logging (NEW)
npm install \
  pino@^9.0.0 \
  pino-pretty@^11.0.0

# Backend - Monitoring (NEW)
npm install \
  @sentry/node@^7.100.0 \
  @sentry/profiling-node

# Backend - Security (NEW)
npm install \
  xss \
  html-entities

# Backend - API Docs (NEW)
npm install \
  swagger-jsdoc \
  swagger-ui-express

# Backend - Compression (NEW)
npm install compression

# Backend - Deployment/Local (NEW)
npm install -g dotenv-cli

# Fix: Downgrade Express
npm uninstall express
npm install express@^4.18.2

# Dev Tools (NEW - Load Testing)
npm install --save-dev k6
```

### Infrastructure & Services

| Component | Technology | Purpose | Cost |
|-----------|-----------|---------|------|
| **Database** | PostgreSQL 15 + pgvector (Supabase) | SQL + vector embeddings | $25/mo starter |
| **Cache** | Redis (Upstash) | BullMQ backend, rate limiting | $0-50/mo |
| **Auth** | Supabase Auth | JWT, user management | Included |
| **LLM** | OpenRouter API | LLM calls (gpt-4o-mini) | $0.15 per 1M tokens |
| **Embeddings** | OpenAI API | text-embedding-ada-002 | $0.02 per 1M tokens |
| **Error Tracking** | Sentry | Error tracking, APM | $29/mo starter |
| **Monitoring** | Healthchecks.io | Uptime monitoring | $5/mo starter |
| **Hosting - Backend** | Oracle Cloud (OCI) | Node.js server | $0-25/mo |
| **Hosting - Frontend** | Vercel | React SPA | $0-20/mo |
| **CDN** | Cloudflare | DDoS protection, CDN | $20/mo starter |
| **Email** | Resend | Transactional emails | $1 per 1000 |
| **Payments** | Razorpay | Subscription billing & invoicing | 2.3% + 0 fixed |

---

## 📂 File Changes Summary

### New Files to Create (27 total)

#### Testing (11 files)
```
server/vitest.config.js
server/tests/setup.js
server/tests/unit/services/ai.openrouter.test.js
server/tests/unit/services/ai.rag.test.js
server/tests/unit/services/ai.intent.test.js
server/tests/unit/services/ai.scoring.test.js
server/tests/unit/services/embedding.embedder.test.js
server/tests/unit/services/embedding.chunker.test.js
server/tests/integration/routes/auth.integration.test.js
server/tests/integration/routes/bots.integration.test.js
server/tests/integration/routes/message.integration.test.js
server/tests/integration/routes/knowledge.integration.test.js
server/tests/integration/routes/webhooks.integration.test.js
server/tests/e2e/userJourney.test.js
server/tests/e2e/whatsappFlow.test.js
server/tests/load/api.load.test.js
```

#### Monitoring & Logging (7 files)
```
server/lib/logger.js
server/lib/sentry.js
server/lib/metrics.js
server/lib/sanitizer.js
server/lib/envValidator.js
server/routes/health.js
server/middleware/requestLogger.js
```

#### Deployment (5 files)
```
Dockerfile
.dockerignore
docker-compose.yml
.github/workflows/ci.yml
.github/workflows/cd.yml
Makefile
```

#### Documentation (6 files)
```
PRODUCTION_ROADMAP.md
AGENT_INSTRUCTIONS.md
PRODUCTION_CHECKLIST.md
docs/DEPLOYMENT.md
docs/MONITORING.md
docs/DISASTER_RECOVERY.md
docs/runbooks/COMMON_INCIDENTS.md
docs/runbooks/DATABASE_DOWN.md
docs/runbooks/REDIS_DOWN.md
docs/runbooks/SECURITY_BREACH.md
lib/swagger.js
README.md (rewrite)
```

### Modified Files (20+ files)

**package.json**
- Add test scripts
- Add new dependencies

**server/app.js**
- Mount logger middleware (first)
- Mount Sentry error handler (last)
- Mount health routes
- Mount Swagger UI
- Add compression middleware

**server/index.js**
- Import and init Sentry
- Validate environment
- Init logger

**All route files** (10 files)
- Add JSDoc comments
- Replace console.log with logger
- Add request ID logging
- Add metrics tracking
- Add Sentry error capture

**All service files** (8 files)
- Replace console.log with logger
- Add error tracking
- Add request ID to logs
- Add JSDoc comments

**All middleware files** (4 files)
- Add logger integration
- Add metrics tracking
- Add error logging

**Authentication**
- `server/middleware/auth.js` — Add logging

**Webhook**
- `server/routes/webhooks.js` — Add rate limiting, sanitization

**Bots**
- `server/routes/bots.js` — Remove debug code, add rotate-keys endpoint

**Database**
- Add new migrations for audit table

---

## 🎯 Simplified Phase Summary

### Phase 1: Foundation (Days 1-5)
**Install:** Testing, logging, monitoring packages
**Do:** Write 50+ tests, replace console.log, fix Express version
**Verify:** `npm test` passes, `npm audit` clean

### Phase 2: Observability (Days 6-8)  
**Install:** Sentry, pino
**Do:** Add health checks, error tracking, metrics
**Verify:** Sentry receives errors, health endpoints work

### Phase 3: Security (Days 9-11)
**Install:** xss, html-entities
**Do:** Sanitize inputs, secure webhooks, add API rotation
**Verify:** XSS tests pass, prompt injection blocked

### Phase 4: Testing Deep Dive (Days 12-15)
**Do:** Add 40+ edge case tests, load testing
**Verify:** Coverage ≥ 80%, load test passes

### Phase 5: Deployment (Days 16-19)
**Install:** Docker, GitHub Actions
**Do:** Containerize app, set up CI/CD pipelines
**Verify:** Docker builds, GitHub Actions passes

### Phase 6: Performance (Days 20-22)
**Do:** Add caching, optimize queries, compress responses
**Verify:** p95 latency < 500ms

### Phase 7: Operations (Days 23-25)
**Do:** Write runbooks, set up monitoring, disaster recovery
**Verify:** Team reads and understands runbooks

### Phase 8: Documentation (Days 26-29)
**Install:** swagger-jsdoc, swagger-ui
**Do:** API docs, README, JSDoc, comments
**Verify:** Swagger UI renders all endpoints

### Phase 9: QA & Launch (Days 30+)
**Do:** Checklist, staging validation, sign-offs
**Verify:** All 12 areas score 10/10

---

## 📋 Daily TODO Template

```markdown
## Day [X]: Phase [Y] — [Task Name]

### Morning (2-3 hours)
- [ ] Read PRODUCTION_ROADMAP.md Phase [Y]
- [ ] Create directory structure
- [ ] Install new packages (if any)
- [ ] Create base files

### Midday (3-4 hours)
- [ ] Implement core functionality
- [ ] Write tests
- [ ] Run: npm test
- [ ] Fix failures

### Evening (1-2 hours)
- [ ] Code review own work
- [ ] Update docs
- [ ] Commit changes
  ```bash
  git add .
  git commit -m "feat: [Phase Y] [descriptive message]"
  ```

### Status
- [ ] ✅ COMPLETE
- [ ] ⏳ IN PROGRESS (50%)
- [ ] ⚠️ BLOCKED: [reason]

### Metrics
- Tests written: [X]
- Coverage: [X]%
- Files modified: [X]
- Commits: [X]
```

---

## 🚀 Launch Readiness Checklist

**Before pushing to production:**

```
TESTING
☐ npm test — all tests pass
☐ Code coverage ≥ 80%
☐ All integration tests passing
☐ Load test: 100 VUs, p95 < 500ms

SECURITY  
☐ npm audit — 0 vulnerabilities
☐ XSS payloads sanitized
☐ Prompt injection blocked
☐ Webhook signatures verified
☐ Rate limits working

DEPLOYMENT
☐ Docker image builds successfully
☐ GitHub Actions CI/CD working
☐ Staging deployment successful
☐ Rollback procedure tested

MONITORING
☐ Health checks responding
☐ Sentry receiving errors
☐ Metrics dashboard working
☐ Runbooks written & reviewed

DOCUMENTATION
☐ Swagger UI complete
☐ README comprehensive
☐ API docs accurate
☐ Deployment guide clear

QA
☐ Smoke tests pass
☐ E2E flows working
☐ No console.log in code
☐ Team sign-off obtained
```

---

## 💡 Pro Tips

1. **Commit early, commit often** — At least 1 commit per day
2. **Test first** — Write test before code (TDD)
3. **No skipping phases** — Each phase builds on previous
4. **Always check coverage** — `npm run test:coverage` after each phase
5. **Document as you go** — Don't leave docs for the end
6. **Staging before production** — Always test in staging first
7. **Keep runbooks current** — Update as you learn new incidents

---

## 📞 Support Resources

- **Testing Issues?** See Vitest docs: https://vitest.dev
- **Docker Issues?** See Docker docs: https://docs.docker.com
- **TypeScript Types?** See JSDoc guide: https://www.typescriptlang.org/docs/handbook/jsdoc-supported-types.html
- **Sentry Setup?** See Sentry docs: https://docs.sentry.io/platforms/node/
- **Database Issues?** See Supabase docs: https://supabase.com/docs

---

## ✅ Success = All 12 Areas at 10/10

When you finish all 9 phases correctly:

| # | Area | Initial | Final |
|----|------|---------|-------|
| 1 | Code Architecture | 8.5 | **10** ✅ |
| 2 | Testing | 1 | **10** ✅ |
| 3 | Security | 7 | **10** ✅ |
| 4 | Dependencies | 5 | **10** ✅ |
| 5 | Logging | 1 | **10** ✅ |
| 6 | Health Checks | 3 | **10** ✅ |
| 7 | Error Tracking | 0 | **10** ✅ |
| 8 | Performance | 6 | **10** ✅ |
| 9 | Deployment | 0 | **10** ✅ |
| 10 | Monitoring | 3 | **10** ✅ |
| 11 | Documentation | 6 | **10** ✅ |
| 12 | Code Quality | 7.5 | **10** ✅ |

**Average: 4.1 → 10.0 🎉**

---

**Ready? Start with Phase 1A.**

```bash
npm install --save-dev vitest @vitest/ui supertest happy-dom c8
```

Let's build something production-grade. 🚀
