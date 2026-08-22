# Disaster Recovery Runbook — poset

**Version:** 1.0  
**Last Updated:** 2026-08-22  
**Owner:** Platform Engineering  
**Review Cycle:** Quarterly

---

## 1. Overview

This runbook covers disaster recovery procedures for the poset platform, including:
- Database backup/restore (Supabase/PostgreSQL)
- Redis cache recovery
- Application rollback
- Full region failover
- Data integrity verification

---

## 2. Recovery Time/Point Objectives (RTO/RPO)

| Component | RTO | RPO | Backup Frequency |
|-----------|-----|-----|------------------|
| PostgreSQL (Supabase) | 30 min | 5 min | Continuous (PITR) + Daily snapshot |
| Redis (Upstash) | 15 min | 1 min | AOF every 1 sec |
| Application Code | 10 min | 0 | Git main branch |
| File Storage (S3) | 60 min | 1 hr | Versioned + Cross-region replication |

---

## 3. Backup Strategy

### 3.1 Supabase (PostgreSQL)

**Continuous Protection:**
- Point-in-Time Recovery (PITR) enabled - 7 day retention
- Automatic base backup daily at 03:00 UTC
- WAL archiving to S3-compatible storage

**Manual Snapshots:**
```bash
# Create manual snapshot before major changes
supabase db dump --schema public --data-only=false > schema_$(date +%Y%m%d).sql
supabase db dump --schema public --data-only=true > data_$(date +%Y%m%d).sql
```

**Verification:**
```bash
# Verify backup integrity
pg_restore --list backup.dump | head -20
pg_verifybackup /path/to/backup
```

### 3.2 Redis (Upstash)

- AOF persistence enabled (fsync every 1 second)
- Cross-region replica in secondary region
- Daily RDB snapshots

### 3.3 Application State

- All deployments tagged in Git with `deploy-<sha>`
- Docker images stored in GitHub Container Registry with immutable tags
- Infrastructure as Code (Terraform) in separate repo

---

## 4. Recovery Procedures

### 4.1 Scenario: Database Corruption / Accidental Data Loss

**Symptoms:** Application errors, missing data, constraint violations

**Steps:**
1. **Assess Impact**
   ```bash
   # Check Supabase dashboard for PITR status
   # Determine last known good timestamp
   ```

2. **Initiate PITR**
   ```bash
   # Via Supabase Dashboard:
   # Project Settings → Database → Point in Time Recovery
   # Select timestamp before corruption
   # Create new branch/project from PITR
   ```

3. **Validate Restored Data**
   ```bash
   # Connect to restored branch
   psql "postgresql://..."
   
   # Run verification queries
   SELECT count(*) FROM workspaces;
   SELECT count(*) FROM conversations WHERE created_at > '2026-01-01';
   SELECT * FROM monthly_reports ORDER BY generated_at DESC LIMIT 5;
   ```

4. **Switch Application**
   ```bash
   # Update DATABASE_URL in environment
   # Deploy with new connection string
   # Run smoke tests
   ```

5. **Post-Recovery**
   - Monitor error rates for 30 min
   - Verify webhook processing
   - Notify stakeholders

---

### 4.2 Scenario: Full Region Outage (Primary AWS Region Down)

**Symptoms:** All health checks failing, DNS not resolving

**Steps:**
1. **Confirm Outage**
   ```bash
   # Check AWS status page
   # Verify multiple services affected
   ```

2. **Failover Database**
   ```bash
   # Promote Supabase read replica in secondary region
   # Or restore from PITR to new project in secondary region
   ```

3. **Failover Redis**
   ```bash
   # Upstash: Update REDIS_URL to secondary region endpoint
   # Verify connection
   ```

4. **Deploy to Secondary Region**
   ```bash
   # Update DNS (Route53 health checks should auto-failover)
   # Or manual DNS update to secondary ALB
   ```

5. **Verify Full Stack**
   ```bash
   curl -f https://api.poset.ai/health/live
   curl -f https://api.poset.ai/health/ready
   # Test WhatsApp webhook
   # Test message pipeline
   ```

---

### 4.3 Scenario: Bad Deployment (Application Bug)

**Symptoms:** Error spike after deploy, health checks failing

**Steps:**
1. **Immediate Rollback (Automated)**
   ```bash
   # GitHub Actions deploy has automatic rollback on health check failure
   # Check Actions tab for rollback status
   ```

2. **Manual Rollback if Needed**
   ```bash
   ssh oracle-user@oracle-host
   docker tag poset-backend:previous poset-backend:latest
   docker rm -f poset-backend
   docker run -d --name poset-backend --env-file /etc/poset/server.env -p 5000:5000 poset-backend:latest
   ```

3. **Verify**
   ```bash
   curl -f http://localhost:5000/health/live
   ```

---

### 4.4 Scenario: Redis Cache Corruption

**Symptoms:** Rate limiting failing, session issues, queue processing stuck

**Steps:**
1. **Flush and Rebuild**
   ```bash
   redis-cli FLUSHALL
   # Or restart Redis container
   ```

2. **Re-warm Critical Caches**
   ```bash
   # Guardrails cache (5 min TTL - will rebuild naturally)
   # Rate limit counters (rebuild on next request)
   # Webhook deduplication (reprocess from DB)
   ```

3. **Verify**
   ```bash
   redis-cli INFO memory
   redis-cli KEYS "rl:*" | wc -l
   ```

---

### 4.5 Scenario: Ransomware / Malicious Data Deletion

**Symptoms:** Mass DELETE statements, encrypted files, ransom notes

**Steps:**
1. **Isolate**
   - Revoke all database credentials immediately
   - Rotate all API keys (Supabase, Razorpay, OpenRouter, etc.)
   - Disable webhook endpoints temporarily

2. **Assess Damage**
   ```sql
   -- Check audit logs for suspicious activity
   SELECT * FROM audit_logs 
   WHERE created_at > NOW() - INTERVAL '1 hour'
   ORDER BY created_at DESC;
   ```

3. **Restore from Clean Backup**
   - Use PITR to point before attack
   - Verify no malicious code in restored data

4. **Post-Incident**
   - Forensic analysis
   - Credential rotation audit
   - Security review

---

## 5. Backup Verification Schedule

### Daily (Automated)
```bash
# GitHub Action: verify-backups.yml
- Check PITR status via Supabase API
- Verify Redis replica lag < 100ms
- Test database connectivity
```

### Weekly (Manual)
```bash
# Run every Monday
./scripts/verify-backups.sh
```

### Monthly (Full DR Drill)
```bash
# Scheduled: First Saturday of month
./scripts/dr-drill.sh
```

**DR Drill Checklist:**
- [ ] Restore database to test project from PITR (random point)
- [ ] Verify row counts match production (±1%)
- [ ] Test application connects to restored DB
- [ ] Run integration test suite against restored data
- [ ] Test Redis failover to replica
- [ ] Document RTO actual vs target
- [ ] Update runbook with lessons learned

---

## 6. Verification Scripts

### 6.1 Database Integrity Check
```sql
-- scripts/verify-db-integrity.sql
-- Run against production and restored DB, compare results

-- Table row counts
SELECT 'workspaces' as table_name, count(*) as row_count FROM workspaces
UNION ALL SELECT 'bots', count(*) FROM bots
UNION ALL SELECT 'conversations', count(*) FROM conversations
UNION ALL SELECT 'messages', count(*) FROM messages
UNION ALL SELECT 'leads', count(*) FROM leads
UNION ALL SELECT 'knowledge_base_documents', count(*) FROM knowledge_base_documents
UNION ALL SELECT 'embeddings', count(*) FROM embeddings
UNION ALL SELECT 'integrations', count(*) FROM integrations
UNION ALL SELECT 'monthly_reports', count(*) FROM monthly_reports;

-- Referential integrity
SELECT 'orphaned_bots' as check, count(*) 
FROM bots b LEFT JOIN workspaces w ON b.workspace_id = w.id WHERE w.id IS NULL;

-- Data freshness
SELECT 'latest_conversation' as metric, max(created_at) as value FROM conversations;
SELECT 'latest_message' as metric, max(created_at) as value FROM messages;

-- Plan distribution
SELECT plan, count(*) FROM workspaces GROUP BY plan;

-- Subscription status
SELECT 
  count(*) FILTER (WHERE razorpay_subscription_id IS NOT NULL) as active_subs,
  count(*) FILTER (WHERE plan IN ('growth','scale')) as paid_plans
FROM workspaces;
```

### 6.2 Application Health Check
```bash
#!/bin/bash
# scripts/health-check.sh

API_URL="${1:-https://api.poset.ai}"

check_endpoint() {
  local name=$1
  local url=$2
  local expected_code=${3:-200}
  
  code=$(curl -s -o /dev/null -w "%{http_code}" "$url" || echo "000")
  if [ "$code" = "$expected_code" ]; then
    echo "✅ $name: HTTP $code"
    return 0
  else
    echo "❌ $name: HTTP $code (expected $expected_code)"
    return 1
  fi
}

echo "=== poset Health Check ==="
failed=0

check_endpoint "Liveness" "$API_URL/health/live" || failed=1
check_endpoint "Readiness" "$API_URL/health/ready" || failed=1
check_endpoint "API Root" "$API_URL/" || failed=1
check_endpoint "Swagger" "$API_URL/api-docs" || failed=1

# Authenticated checks (need token)
if [ -n "$TEST_TOKEN" ]; then
  check_endpoint "Workspaces" "$API_URL/api/v1/workspaces" || failed=1
  check_endpoint "Bots" "$API_URL/api/v1/bots" || failed=1
fi

if [ $failed -eq 0 ]; then
  echo "=== All checks passed ==="
  exit 0
else
  echo "=== $failed checks failed ==="
  exit 1
fi
```

### 6.3 Backup Verification Script
```bash
#!/bin/bash
# scripts/verify-backups.sh

set -euo pipefail

echo "=== Backup Verification $(date) ==="

# 1. Check Supabase PITR status
echo "1. Checking Supabase PITR..."
PITR_STATUS=$(curl -s -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
  "https://api.supabase.com/v1/projects/$SUPABASE_PROJECT_ID/database/backups" \
  | jq -r '.[0].status')
  
if [ "$PITR_STATUS" = "completed" ]; then
  echo "✅ PITR: $PITR_STATUS"
else
  echo "❌ PITR: $PITR_STATUS"
  exit 1
fi

# 2. Check Redis replica
echo "2. Checking Redis replica..."
REPLICA_LAG=$(redis-cli -h $REDIS_REPLICA_HOST INFO replication | grep master_link_status | cut -d: -f2 | tr -d '\r')
if [ "$REPLICA_LAG" = "up" ]; then
  echo "✅ Redis replica: up"
else
  echo "❌ Redis replica: $REPLICA_LAG"
  exit 1
fi

# 3. Test database connectivity
echo "3. Testing database connectivity..."
psql "$DATABASE_URL" -c "SELECT 1;" > /dev/null
echo "✅ Database connection OK"

# 4. Verify critical tables exist
echo "4. Verifying schema..."
TABLES=("workspaces" "bots" "conversations" "messages" "leads" "embeddings" "monthly_reports")
for table in "${TABLES[@]}"; do
  COUNT=$(psql "$DATABASE_URL" -t -c "SELECT count(*) FROM $table;")
  echo "  $table: $COUNT rows"
done

echo "=== All backup verifications passed ==="
```

---

## 7. Communication Plan

### Internal
| Severity | Channel | Timeline |
|----------|---------|----------|
| SEV-1 (Data loss) | #incidents + PagerDuty | Immediate |
| SEV-2 (Partial outage) | #incidents | Within 15 min |
| SEV-3 (Degraded) | #platform | Within 1 hour |

### External (Customers)
- Status page: status.poset.ai
- Email for SEV-1 affecting customer data
- In-app banner for degraded performance

---

## 8. Post-Incident Process

1. **Incident Review** (within 48 hours)
   - Timeline reconstruction
   - Root cause analysis (5 Whys)
   - Action items with owners/dates

2. **Runbook Update**
   - Add new scenarios discovered
   - Update commands that failed
   - Improve verification steps

3. **Share Learnings**
   - Post-mortem in Notion
   - Team retrospective
   - Update onboarding docs

---

## 9. Key Contacts

| Role | Name | Contact |
|------|------|---------|
| Incident Commander | Platform Lead | Slack + Phone |
| Database Admin | Backend Lead | Slack + Phone |
| Infra/DevOps | DevOps Engineer | Slack + Phone |
| Supabase Support | Enterprise Support | support@supabase.io |
| Upstash Support | Enterprise Support | support@upstash.com |

---

## 10. Appendix: Useful Commands

```bash
# Supabase CLI
supabase projects list
supabase db dump --project-ref $REF
supabase branches create --project-ref $REF --name recovery-$(date +%s)

# Docker
docker ps --filter name=poset-backend --format "table {{.Names}}\t{{.Status}}\t{{.Image}}"
docker logs poset-backend --tail 100 -f

# Redis
redis-cli -h $HOST -p $PORT --scan --pattern "rl:*" | wc -l
redis-cli -h $HOST -p $PORT INFO stats

# PostgreSQL
psql "$DATABASE_URL" -c "SELECT pg_size_pretty(pg_database_size(current_database()));"
psql "$DATABASE_URL" -c "SELECT * FROM pg_stat_activity WHERE state = 'active';"

# Kubernetes (if applicable)
kubectl get pods -n poset -o wide
kubectl logs -n poset -l app=poset-backend --tail=100 -f
```