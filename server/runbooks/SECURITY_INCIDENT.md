# Runbook: Security Incident Response

## Token Leak / Service-Role Leak
- **Immediate Revoke**: Revoke any leaked service roles or tokens from the Supabase/Provider dashboard.
- **Rotate Secrets**: Rotate all environment secrets and API keys.
- **Audit Logs**: Check `audit_logs` table for any unauthorized activity.
- **Identify Affected Users**: Use logs to find if any user data was accessed.

## Triage
- **Initial Report**: Record source and time of discovery.
- **Scope Assessment**: Determine what data/systems were compromised.
- **Priority**: Mark as P0 (Critical).

## Customer Notification
- **Transparency**: Notify affected users within 24 hours of confirmation.
- **Direct Email**: Send a clear explanation of what happened and what steps are being taken.
- **Help Center**: Update FAQ with security-related information.
- **Legal**: Consult legal counsel for compliance with data protection laws (e.g., GDPR).

## Remediation
- **Root Cause Analysis (RCA)**: Determine how the leak occurred (e.g., exposed .env file).
- **Hardening**: Implement more restrictive RLS policies and access controls.
- **Process Update**: Review and update secret management processes.
