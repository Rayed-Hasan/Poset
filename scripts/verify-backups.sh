#!/bin/bash
# =============================================================================
# Backup Verification Script — poset
# Runs daily via GitHub Actions, manually for DR drills
# =============================================================================

set -euo pipefail

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }

# Configuration
SUPABASE_PROJECT_ID="${SUPABASE_PROJECT_ID:-}"
SUPABASE_SERVICE_KEY="${SUPABASE_SERVICE_KEY:-}"
DATABASE_URL="${DATABASE_URL:-}"
REDIS_PRIMARY_URL="${REDIS_PRIMARY_URL:-}"
REDIS_REPLICA_URL="${REDIS_REPLICA_URL:-}"

FAILED_CHECKS=0

check_supabase_pitr() {
  log_info "Checking Supabase PITR status..."
  
  if [ -z "$SUPABASE_PROJECT_ID" ] || [ -z "$SUPABASE_SERVICE_KEY" ]; then
    log_warn "Supabase credentials not configured, skipping PITR check"
    return 0
  fi
  
  RESPONSE=$(curl -s -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
    "https://api.supabase.com/v1/projects/$SUPABASE_PROJECT_ID/database/backups" \
    -H "Accept: application/json")
  
  if echo "$RESPONSE" | jq -e '.[0].status == "completed"' > /dev/null; then
    LAST_BACKUP=$(echo "$RESPONSE" | jq -r '.[0].created_at')
    log_info "✅ PITR: Last backup completed at $LAST_BACKUP"
    return 0
  else
    STATUS=$(echo "$RESPONSE" | jq -r '.[0].status // "unknown"')
    log_error "❌ PITR: Status is $STATUS"
    ((FAILED_CHECKS++))
    return 1
  fi
}

check_database_connectivity() {
  log_info "Testing database connectivity..."
  
  if [ -z "$DATABASE_URL" ]; then
    log_warn "DATABASE_URL not configured, skipping"
    return 0
  fi
  
  if psql "$DATABASE_URL" -c "SELECT 1;" > /dev/null 2>&1; then
    log_info "✅ Database connection OK"
    return 0
  else
    log_error "❌ Database connection failed"
    ((FAILED_CHECKS++))
    return 1
  fi
}

check_database_integrity() {
  log_info "Verifying database integrity..."
  
  if [ -z "$DATABASE_URL" ]; then
    log_warn "DATABASE_URL not configured, skipping"
    return 0
  fi
  
  # Critical tables check
  TABLES=("workspaces" "bots" "conversations" "messages" "leads" "knowledge_base_documents" "embeddings" "integrations" "monthly_reports" "audit_logs" "llm_usage_events")
  
  for table in "${TABLES[@]}"; do
    COUNT=$(psql "$DATABASE_URL" -t -c "SELECT count(*) FROM $table;" 2>/dev/null | xargs)
    if [ -n "$COUNT" ] && [ "$COUNT" -ge 0 ]; then
      log_info "  $table: $COUNT rows"
    else
      log_error "  $table: FAILED to query"
      ((FAILED_CHECKS++))
    fi
  done
  
  # Referential integrity checks
  ORPHANED_BOTS=$(psql "$DATABASE_URL" -t -c "
    SELECT count(*) FROM bots b LEFT JOIN workspaces w ON b.workspace_id = w.id WHERE w.id IS NULL;
  " 2>/dev/null | xargs)
  
  if [ "$ORPHANED_BOTS" -eq 0 ]; then
    log_info "✅ Referential integrity: No orphaned bots"
  else
    log_warn "⚠️  Found $ORPHANED_BOTS orphaned bots"
  fi
  
  # Data freshness
  LATEST_CONVO=$(psql "$DATABASE_URL" -t -c "SELECT max(created_at) FROM conversations;" 2>/dev/null | xargs)
  log_info "  Latest conversation: $LATEST_CONVO"
  
  return 0
}

check_redis_primary() {
  log_info "Checking Redis primary..."
  
  if [ -z "$REDIS_PRIMARY_URL" ]; then
    log_warn "REDIS_PRIMARY_URL not configured, skipping"
    return 0
  fi
  
  if redis-cli -u "$REDIS_PRIMARY_URL" PING 2>/dev/null | grep -q "PONG"; then
    MEMORY=$(redis-cli -u "$REDIS_PRIMARY_URL" INFO memory | grep used_memory_human | cut -d: -f2 | tr -d '\r')
    log_info "✅ Redis primary: PONG (memory: $MEMORY)"
    return 0
  else
    log_error "❌ Redis primary: No response"
    ((FAILED_CHECKS++))
    return 1
  fi
}

check_redis_replica() {
  log_info "Checking Redis replica..."
  
  if [ -z "$REDIS_REPLICA_URL" ]; then
    log_warn "REDIS_REPLICA_URL not configured, skipping"
    return 0
  fi
  
  REPLICA_STATUS=$(redis-cli -u "$REDIS_REPLICA_URL" INFO replication 2>/dev/null | grep master_link_status | cut -d: -f2 | tr -d '\r')
  
  if [ "$REPLICA_STATUS" = "up" ]; then
    LAG=$(redis-cli -u "$REDIS_REPLICA_URL" INFO replication 2>/dev/null | grep master_last_io_seconds_ago | cut -d: -f2 | tr -d '\r')
    log_info "✅ Redis replica: up (lag: ${LAG:-unknown}s)"
    return 0
  else
    log_warn "⚠️  Redis replica status: $REPLICA_STATUS"
    # Not a hard failure - replica might be temporarily down
    return 0
  fi
}

check_rate_limit_keys() {
  log_info "Checking rate limit keys..."
  
  if [ -z "$REDIS_PRIMARY_URL" ]; then
    return 0
  fi
  
  RL_KEYS=$(redis-cli -u "$REDIS_PRIMARY_URL" --scan --pattern "rl:*" 2>/dev/null | wc -l)
  SEC_KEYS=$(redis-cli -u "$REDIS_PRIMARY_URL" --scan --pattern "rl:security:*" 2>/dev/null | wc -l)
  
  log_info "  Rate limit keys: $RL_KEYS"
  log_info "  Security violation keys: $SEC_KEYS"
  
  return 0
}

check_disk_space() {
  log_info "Checking disk space..."
  
  # Check database size
  if [ -n "$DATABASE_URL" ]; then
    DB_SIZE=$(psql "$DATABASE_URL" -t -c "SELECT pg_size_pretty(pg_database_size(current_database()));" 2>/dev/null | xargs)
    log_info "  Database size: $DB_SIZE"
  fi
  
  # Check Redis memory
  if [ -n "$REDIS_PRIMARY_URL" ]; then
    REDIS_MEM=$(redis-cli -u "$REDIS_PRIMARY_URL" INFO memory | grep used_memory_human | cut -d: -f2 | tr -d '\r')
    log_info "  Redis memory: $REDIS_MEM"
  fi
  
  return 0
}

check_subscription_health() {
  log_info "Checking subscription health..."
  
  if [ -z "$DATABASE_URL" ]; then
    return 0
  fi
  
  EXPIRED_SUBS=$(psql "$DATABASE_URL" -t -c "
    SELECT count(*) FROM workspaces 
    WHERE plan IN ('growth','scale') 
    AND plan_expires_at IS NOT NULL 
    AND plan_expires_at < NOW()
    AND razorpay_subscription_id IS NULL;
  " 2>/dev/null | xargs)
  
  if [ "$EXPIRED_SUBS" -eq 0 ]; then
    log_info "✅ No expired subscriptions without active Razorpay sub"
  else
    log_warn "⚠️  Found $EXPIRED_SUBS workspaces with expired plans but no active subscription"
  fi
  
  ACTIVE_SUBS=$(psql "$DATABASE_URL" -t -c "
    SELECT count(*) FROM workspaces WHERE razorpay_subscription_id IS NOT NULL;
  " 2>/dev/null | xargs)
  
  log_info "  Active Razorpay subscriptions: $ACTIVE_SUBS"
  
  return 0
}

# Main execution
main() {
  echo "=========================================="
  echo "poset Backup Verification - $(date)"
  echo "=========================================="
  
  check_supabase_pitr
  check_database_connectivity
  check_database_integrity
  check_redis_primary
  check_redis_replica
  check_rate_limit_keys
  check_disk_space
  check_subscription_health
  
  echo "=========================================="
  if [ $FAILED_CHECKS -eq 0 ]; then
    log_info "=== ALL CHECKS PASSED ==="
    exit 0
  else
    log_error "=== $FAILED_CHECKS CHECKS FAILED ==="
    exit 1
  fi
}

main "$@"