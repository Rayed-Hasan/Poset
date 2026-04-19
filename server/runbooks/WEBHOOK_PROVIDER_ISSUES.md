# Runbook: Webhook Provider Issues (Meta/Razorpay)

## Signature Failures
- **Check Key**: Verify that the webhook secret matches the provider's key.
- **Clock Drift**: Check for server clock drift if using time-based signatures.
- **Provider Update**: Check for any API/SDK updates from the provider.

## Triage
- **Webhook Logs**: Check server logs for `Webhook signature verification failed`.
- **Provider Dashboard**: Check Meta/Razorpay dashboard for delivery failures and error codes.
- **Manual Verification**: Manually verify a sample payload with the secret.

## Mitigation
- **Key Rotation**: Rotate the webhook secret if a leak is suspected.
- **Manual Reprocess**: Manually re-trigger failed webhooks from the provider dashboard once the issue is resolved.
- **Temporary Bypass**: (Extreme caution) Temporarily disable signature verification for critical events if the provider's signing service is down.
