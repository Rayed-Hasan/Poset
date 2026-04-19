# Runbook: Redis Outage (Upstash/Self-Hosted)

## Degradation Behaviors
- **BullMQ**: Background jobs (emails, reports, automations) will fail or be delayed.
- **Rate-Limiting**: Global rate-limits will fail-open (allow all requests) or fail-closed (block all requests) based on configuration. Default: fail-open.
- **Caching**: Dashboard stats and other cached data will default to database queries, causing performance degradation.

## Triage
- **Check Status**: Check Upstash status or internal Redis metrics.
- **Health Endpoint**: Verify `GET /api/health` returns `redis: "error"`.
- **Logs**: Check server logs for `ioredis` or `BullMQ` connection errors.

## Mitigation
- **Restart Redis**: If self-hosted, attempt a service restart.
- **Failover**: Switch to a backup Redis instance if configured.
- **Circuit Breakers**: Disable non-essential background jobs until Redis is back.
