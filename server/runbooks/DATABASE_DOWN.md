# Runbook: Database Outage (Supabase)

## Triage
- **Check Status**: Check [Supabase Status](https://status.supabase.com/).
- **Health Endpoint**: Verify `GET /api/health` returns `db: "error"`.
- **Logs**: Check server logs for `PostgrestError` or connection timeouts.

## Mitigation
- **Read-Only Mode**: If primary is down, consider read-only replicas if available.
- **Failover**: If Supabase provides an automated failover, wait for completion.
- **Circuit Breakers**: Ensure the server isn't continuously retrying and overwhelming the connection pool.

## Customer Comms
- **Status Page**: Update within 15 minutes of P0 detection.
- **Direct Email**: Send to workspace admins for P0 outages longer than 30 minutes.
- **Support**: Prepare internal support team with the "Database Outage" script.
