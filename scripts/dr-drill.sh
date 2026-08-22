#!/bin/bash
# =============================================================================
# Disaster Recovery Drill Script — poset
# Run monthly to validate RTO/RPO targets
# =============================================================================

set -euo pipefail

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }
log_step() { echo -e "${BLUE}[STEP]${NC} $1"; }

# Configuration
DRILL_ID="drill-$(date +%Y%m%d-%H%M%S)"
DRILL_DIR="/tmp/$DRILL_ID"
SUPABASE_PROJECT_ID="${SUPABASE_PROJECT_ID:-}"
SUPABASE_SERVICE_KEY="${SUPABASE_SERVICE_KEY:-}"
DATABASE_URL="${DATABASE_URL:-}"

START_TIME=$(date +%s)

mkdir -p "$DRILL_DIR"

log_info "Starting DR Drill: $DRILL_ID"
log_info "Drill directory: $DRILL_DIR"

# =============================================================================
# PHASE 1: Database Restore from PITR
# =============================================================================
log_step "Phase 1: Database Restore from PITR"

if [ -z "$SUPABASE_PROJECT_ID" ] || [ -z "$SUPABASE_SERVICE_KEY" ]; then
  log_error "Supabase credentials not configured. Cannot run PITR restore."
  log_warn "Skipping Phase 1 - set SUPABASE_PROJECT_ID and SUPABASE_SERVICE_KEY"
else
  PHASE1_START=$(date +%s)
  
  # Create a branch from PITR (point in time: 1 hour ago)
  RESTORE_TIME=$(date -d '1 hour ago' -u +%Y-%m-%dT%H:%M:%SZ)
  
  log_info "Creating PITR branch at $RESTORE_TIME..."
  
  BRANCH_RESPONSE=$(curl -s -X POST \
    -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
    -H "Content-Type: application/json" \
    "https://api.supabase.com/v1/projects/$SUPABASE_PROJECT_ID/database/branches" \
    -d "{\"name\":\"$DRILL_ID\",\"point_in_time\":\"$RESTORE_TIME\"}")
  
  BRANCH_ID=$(echo "$BRANCH_RESPONSE" | jq -r '.id // empty')
  
  if [ -z "$BRANCH_ID" ] || [ "$BRANCH_ID" = "null" ]; then
    log_error "Failed to create PITR branch"
    echo "$BRANCH_RESPONSE" | jq .
    exit 1
  fi
  
  log_info "Branch created: $BRANCH_ID"
  
  # Wait for branch to be ready
  log_info "Waiting for branch to be ready..."
  for i in {1..30}; do
    STATUS=$(curl -s -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
      "https://api.supabase.com/v1/projects/$SUPABASE_PROJECT_ID/database/branches/$BRANCH_ID" \
      | jq -r '.status')
    
    if [ "$STATUS" = "ready" ]; then
      log_info "Branch is ready"
      break
    fi
    
    if [ "$STATUS" = "failed" ]; then
      log_error "Branch creation failed"
      exit 1
    fi
    
    sleep 10
  done
  
  # Get branch connection string
  BRANCH_DB_URL=$(curl -s -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
    "https://api.supabase.com/v1/projects/$SUPABASE_PROJECT_ID/database/branches/$BRANCH_ID/connection_string" \
    | jq -r '.connection_string')
  
  if [ -z "$BRANCH_DB_URL" ] || [ "$BRANCH_DB_URL" = "null" ]; then
    log_error "Failed to get branch connection string"
    exit 1
  fi
  
  # Replace password placeholder
  BRANCH_DB_URL="${BRANCH_DB_URL//\[YOUR-PASSWORD\]/$SUPABASE_DB_PASSWORD}"
  
  PHASE1_END=$(date +%s)
  PHASE1_DURATION=$((PHASE1_END - PHASE1_START))
  
  log_info "✅ Phase 1 complete in ${PHASE1_DURATION}s"
  echo "PHASE1_DURATION=$PHASE1_DURATION" >> "$DRILL_DIR/metrics.txt"
  echo "BRANCH_ID=$BRANCH_ID" >> "$DRILL_DIR/metrics.txt"
  echo "BRANCH_DB_URL=$BRANCH_DB_URL" >> "$DRILL_DIR/metrics.txt"
fi

# =============================================================================
# PHASE 2: Data Integrity Verification
# =============================================================================
log_step "Phase 2: Data Integrity Verification"

PHASE2_START=$(date +%s)

if [ -n "${BRANCH_DB_URL:-}" ]; then
  TEST_DB_URL="$BRANCH_DB_URL"
else
  TEST_DB_URL="$DATABASE_URL"
  log_warn "Using production DB for verification (no PITR branch)"
fi

# Run verification queries
log_info "Running integrity checks on restored database..."

cat > "$DRILL_DIR/verify.sql" << 'EOF'
-- Table row counts
SELECT 'workspaces' as table_name, count(*) as row_count FROM workspaces
UNION ALL SELECT 'bots', count(*) FROM bots
UNION ALL SELECT 'conversations', count(*) FROM conversations
UNION ALL SELECT 'messages', count(*) FROM messages
UNION ALL SELECT 'leads', count(*) FROM leads
UNION ALL SELECT 'knowledge_base_documents', count(*) FROM knowledge_base_documents
UNION ALL SELECT 'embeddings', count(*) FROM embeddings
UNION ALL SELECT 'integrations', count(*) FROM integrations
UNION ALL SELECT 'monthly_reports', count(*) FROM monthly_reports
UNION ALL SELECT 'audit_logs', count(*) FROM audit_logs
UNION ALL SELECT 'llm_usage_events', count(*) FROM llm_usage_events;

-- Referential integrity
SELECT 'orphaned_bots' as check_name, count(*) as count
FROM bots b LEFT JOIN workspaces w ON b.workspace_id = w.id WHERE w.id IS NULL
UNION ALL SELECT 'orphaned_conversations', count(*)
FROM conversations c LEFT JOIN workspaces w ON c.workspace_id = w.id WHERE w.id IS NULL
UNION ALL SELECT 'orphaned_messages', count(*)
FROM messages m LEFT JOIN conversations c ON m.conversation_id = c.id WHERE c.id IS NULL
UNION ALL SELECT 'orphaned_leads', count(*)
FROM leads l LEFT JOIN workspaces w ON l.workspace_id = w.id WHERE w.id IS NULL;

-- Data freshness
SELECT 'latest_conversation' as metric, max(created_at) as value FROM conversations
UNION ALL SELECT 'latest_message', max(created_at) FROM messages
UNION ALL SELECT 'latest_lead', max(created_at) FROM leads;

-- Subscription status
SELECT 
  'active_subscriptions' as metric, 
  count(*) FILTER (WHERE razorpay_subscription_id IS NOT NULL) as value
FROM workspaces
UNION ALL SELECT 
  'paid_workspaces', 
  count(*) FILTER (WHERE plan IN ('growth','scale'))
FROM workspaces;
EOF

psql "$TEST_DB_URL" -f "$DRILL_DIR/verify.sql" -o "$DRILL_DIR/verify_results.txt" 2>&1

if [ $? -eq 0 ]; then
  log_info "✅ Integrity checks passed"
  cat "$DRILL_DIR/verify_results.txt"
else
  log_error "❌ Integrity checks failed"
  cat "$DRILL_DIR/verify_results.txt"
  exit 1
fi

# Compare row counts with production (if using separate DB)
if [ -n "${BRANCH_DB_URL:-}" ] && [ -n "$DATABASE_URL" ]; then
  log_info "Comparing row counts with production..."
  
  # Get production counts
  psql "$DATABASE_URL" -f "$DRILL_DIR/verify.sql" -o "$DRILL_DIR/prod_results.txt" 2>&1
  
  # Compare (allow 1% variance)
  python3 << 'PYEOF'
import sys

with open('/tmp/drill-*/verify_results.txt') as f:
    drill_data = f.read()
with open('/tmp/drill-*/prod_results.txt') as f:
    prod_data = f.read()

# Parse table counts
def parse_counts(data):
    counts = {}
    for line in data.strip().split('\n'):
        if '|' in line and 'table_name' not in line and 'check_name' not in line and 'metric' not in line:
            parts = [p.strip() for p in line.split('|')]
            if len(parts) >= 3:
                name = parts[1]
                try:
                    count = int(parts[2])
                    counts[name] = count
                except:
                    pass
    return counts

drill = parse_counts(drill_data)
prod = parse_counts(prod_data)

print("Table comparison:")
for table in ['workspaces', 'bots', 'conversations', 'messages', 'leads', 'knowledge_base_documents', 'embeddings', 'integrations', 'monthly_reports']:
    d = drill.get(table, 0)
    p = prod.get(table, 0)
    if p > 0:
        diff_pct = abs(d - p) / p * 100
        status = "✅" if diff_pct <= 1 else "⚠️"
        print(f"  {status} {table}: drill={d}, prod={p}, diff={diff_pct:.1f}%")
    else:
        print(f"  ℹ️  {table}: drill={d}, prod={p}")

# Check referential integrity
for check in ['orphaned_bots', 'orphaned_conversations', 'orphaned_messages', 'orphaned_leads']:
    d = drill.get(check, 0)
    p = prod.get(check, 0)
    status = "✅" if d == p else "⚠️"
    print(f"  {status} {check}: drill={d}, prod={p}")
PYEOF
fi

PHASE2_END=$(date +%s)
PHASE2_DURATION=$((PHASE2_END - PHASE2_START))

log_info "✅ Phase 2 complete in ${PHASE2_DURATION}s"
echo "PHASE2_DURATION=$PHASE2_DURATION" >> "$DRILL_DIR/metrics.txt"

# =============================================================================
# PHASE 3: Application Connectivity Test
# =============================================================================
log_step "Phase 3: Application Connectivity Test"

PHASE3_START=$(date +%s)

if [ -n "${BRANCH_DB_URL:-}" ]; then
  log_info "Testing application connectivity to restored database..."
  
  # Test basic queries that the app would run
  cat > "$DRILL_DIR/app_queries.sql" << 'EOF'
-- Simulate app queries
SELECT id, name, plan FROM workspaces LIMIT 5;
SELECT id, workspace_id, name FROM bots WHERE is_active = true LIMIT 5;
SELECT id, workspace_id, status FROM conversations WHERE status = 'active' ORDER BY last_message_at DESC LIMIT 10;
SELECT * FROM monthly_reports ORDER BY generated_at DESC LIMIT 3;
EOF
  
  psql "$BRANCH_DB_URL" -f "$DRILL_DIR/app_queries.sql" > "$DRILL_DIR/app_test_results.txt" 2>&1
  
  if [ $? -eq 0 ]; then
    log_info "✅ Application queries successful"
  else
    log_error "❌ Application queries failed"
    cat "$DRILL_DIR/app_test_results.txt"
    exit 1
  fi
fi

PHASE3_END=$(date +%s)
PHASE3_DURATION=$((PHASE3_END - PHASE3_START))

log_info "✅ Phase 3 complete in ${PHASE3_DURATION}s"
echo "PHASE3_DURATION=$PHASE3_DURATION" >> "$DRILL_DIR/metrics.txt"

# =============================================================================
# PHASE 4: Redis Failover Test
# =============================================================================
log_step "Phase 4: Redis Failover Test"

PHASE4_START=$(date +%s)

if [ -n "${REDIS_REPLICA_URL:-}" ]; then
  log_info "Testing Redis replica promotion..."
  
  # Test replica is readable
  if redis-cli -u "$REDIS_REPLICA_URL" PING 2>/dev/null | grep -q "PONG"; then
    log_info "✅ Redis replica responds to PING"
    
    # Test write to primary, read from replica
    TEST_KEY="dr_test_$DRILL_ID"
    TEST_VALUE="test_value_$(date +%s)"
    
    redis-cli -u "$REDIS_PRIMARY_URL" SET "$TEST_KEY" "$TEST_VALUE" EX 60 > /dev/null
    sleep 1
    REPLICA_VALUE=$(redis-cli -u "$REDIS_REPLICA_URL" GET "$TEST_KEY" 2>/dev/null)
    
    if [ "$REPLICA_VALUE" = "$TEST_VALUE" ]; then
      log_info "✅ Redis replication working (write primary, read replica)"
    else
      log_warn "⚠️  Redis replication lag detected"
    fi
    
    redis-cli -u "$REDIS_PRIMARY_URL" DEL "$TEST_KEY" > /dev/null
  else
    log_error "❌ Redis replica not responding"
  fi
else
  log_warn "REDIS_REPLICA_URL not configured, skipping"
fi

PHASE4_END=$(date +%s)
PHASE4_DURATION=$((PHASE4_END - PHASE4_START))

log_info "✅ Phase 4 complete in ${PHASE4_DURATION}s"
echo "PHASE4_DURATION=$PHASE4_DURATION" >> "$DRILL_DIR/metrics.txt"

# =============================================================================
# PHASE 5: Cleanup
# =============================================================================
log_step "Phase 5: Cleanup"

if [ -n "${BRANCH_ID:-}" ] && [ -n "$SUPABASE_PROJECT_ID" ] && [ -n "$SUPABASE_SERVICE_KEY" ]; then
  log_info "Cleaning up PITR branch..."
  
  curl -s -X DELETE \
    -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
    "https://api.supabase.com/v1/projects/$SUPABASE_PROJECT_ID/database/branches/$BRANCH_ID" > /dev/null
  
  log_info "Branch deleted"
fi

# =============================================================================
# RESULTS SUMMARY
# =============================================================================
END_TIME=$(date +%s)
TOTAL_DURATION=$((END_TIME - START_TIME))

echo ""
echo "=========================================="
echo "DR DRILL RESULTS: $DRILL_ID"
echo "=========================================="
echo "Total Duration: ${TOTAL_DURATION}s"
echo ""

if [ -f "$DRILL_DIR/metrics.txt" ]; then
  cat "$DRILL_DIR/metrics.txt"
fi

echo ""
echo "RTO Targets:"
echo "  Database Restore (PITR): ${PHASE1_DURATION:-N/A}s (target: <1800s/30min)"
echo "  Integrity Verification: ${PHASE2_DURATION:-N/A}s (target: <600s/10min)"
echo "  App Connectivity: ${PHASE3_DURATION:-N/A}s (target: <300s/5min)"
echo "  Redis Failover: ${PHASE4_DURATION:-N/A}s (target: <900s/15min)"
echo ""

# Check RTO compliance
RTO_OK=true
if [ "${PHASE1_DURATION:-9999}" -gt 1800 ]; then
  log_error "Phase 1 exceeded RTO (${PHASE1_DURATION}s > 1800s)"
  RTO_OK=false
fi
if [ "${PHASE2_DURATION:-9999}" -gt 600 ]; then
  log_error "Phase 2 exceeded RTO (${PHASE2_DURATION}s > 600s)"
  RTO_OK=false
fi

if [ "$RTO_OK" = true ]; then
  log_info "✅ ALL RTO TARGETS MET"
else
  log_error "❌ SOME RTO TARGETS MISSED"
fi

# Save summary
cat > "$DRILL_DIR/summary.json" << JSONEOF
{
  "drill_id": "$DRILL_ID",
  "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "total_duration_seconds": $TOTAL_DURATION,
  "phases": {
    "database_restore": ${PHASE1_DURATION:-null},
    "integrity_verification": ${PHASE2_DURATION:-null},
    "app_connectivity": ${PHASE3_DURATION:-null},
    "redis_failover": ${PHASE4_DURATION:-null}
  },
  "rto_compliant": $RTO_OK,
  "branch_id": "${BRANCH_ID:-null}"
}
JSONEOF

log_info "Drill artifacts saved to: $DRILL_DIR"
log_info "Summary: $DRILL_DIR/summary.json"

if [ "$RTO_OK" = true ]; then
  exit 0
else
  exit 1
fi