# Runbook: LLM Outage (OpenRouter/OpenAI)

## Fallback Behaviors
- **Primary LLM (OpenRouter)**: If down, fall back to secondary (e.g., OpenAI, Anthropic).
- **Secondary LLM**: If both down, fall back to static responses or "LLM is temporarily unavailable" messages.
- **Degradation**: Switch to smaller, faster models if the primary model is slow.

## Triage
- **Check Status**: Check [OpenRouter Status](https://status.openrouter.ai/) or provider-specific status pages.
- **Health Endpoint**: Verify `GET /api/health` returns `llm: "error"`.
- **Logs**: Check server logs for `OpenRouterError` or `5xx` responses.

## Mitigation
- **Update Fallback Config**: Adjust `LLM_FALLBACK_MODEL` in environment variables.
- **Circuit Breakers**: Stop LLM-heavy features like auto-responders until service is stable.
- **Manual Control**: Disable AI features in the workspace settings.
- **Rate-Limiting**: Implement stricter rate-limits for LLM requests during outages.
