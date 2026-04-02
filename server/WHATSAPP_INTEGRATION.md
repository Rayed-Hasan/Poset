# WhatsApp Integration — Architecture & Implementation Guide

## Overview

WhatsApp integration connects the Velora AI sales agent to customers via WhatsApp Business API (Meta Cloud API). This document describes the architecture, data flow, and patterns used.

---

## Architecture

### Components

```
Meta Cloud API
    ↓ (webhook POST)

Webhook Handler (/api/webhooks/whatsapp)
    ├─ Signature verification (security boundary)
    ├─ Metadata extraction

Router (services/whatsapp/router.js)
    ├─ Route by phone_number_id → workspace
    ├─ Find/create conversation & lead

AI Pipeline (reused from web widget)
    ├─ Intent classification
    ├─ Strategy selection
    ├─ RAG retrieval
    ├─ LLM generation
    ├─ Lead scoring

Sender (services/whatsapp/sender.js)
    ├─ 24h window check
    ├─ Meta API call
    ├─ Message storage

Opt-out Handler (services/whatsapp/optout.js)
    ├─ Detect "STOP" keywords
    ├─ Mark lead as opted_out
```

### Data Models

#### integrations table
```sql
{
  id: uuid (PK),
  workspace_id: uuid (FK),
  bot_id: uuid (FK),
  channel: 'whatsapp',
  status: 'connected' | 'disconnected',
  meta_phone_number_id: string,           -- From Meta dashboard
  meta_access_token: string,              -- TODO: Encrypt in production
  meta_business_account_id: string (opt),
  created_at: timestamp,
  updated_at: timestamp,
  last_tested_at: timestamp
}
```

#### conversations table (unchanged)
- Includes `visitor_identifier` for WhatsApp phone number
- Includes `channel` field: 'whatsapp' | 'web_widget'

#### messages table (unchanged)
- Includes `meta_message_id` for tracking
- Includes `channel` field for routing logs

#### leads table (unchanged)
- `source` field: 'web_widget' | 'whatsapp'
- `status` field: 'new' | 'opted_out' | 'archived'
- `phone` field: stores WhatsApp phone number

---

## Request Flow

### 1. Customer sends message on WhatsApp

Customer opens WhatsApp → Finds business number → Sends message

### 2. Meta sends webhook to our server

```
POST https://api.velora.io/api/webhooks/whatsapp
Header: X-Hub-Signature-256: sha256=<signature>
Body: {
  "entry": [{
    "changes": [{
      "value": {
        "metadata": {
          "phone_number_id": "123456789"
        },
        "messages": [{
          "from": "15551234567",
          "id": "wamid.xxx",
          "timestamp": "1234567890",
          "text": { "body": "Hi, how much is this?" }
        }]
      }
    }]
  }]
}
```

### 3. Webhook handler processes

1. **Verify signature** (security)
   - Reconstruct HMAC using webhook secret
   - Compare with X-Hub-Signature-256 header
   - Reject if invalid

2. **Extract metadata**
   - phone_number_id, sender phone, message text, timestamp

3. **Route to workspace**
   - Look up integrations table by phone_number_id
   - Get workspace_id + bot_id + access_token

4. **Find or create conversation**
   - Search for existing conversation (by visitor_identifier)
   - Create new if first message (create lead too)

5. **Check opt-out status**
   - If lead.status = 'opted_out', don't respond

6. **Handle opt-out keywords**
   - If message = "STOP", mark lead as opted_out

7. **Check 24-hour window**
   - Last user message within 24h?
   - If outside window, don't respond (Meta API will reject anyway)

8. **Run AI pipeline** (reuse from webhook route)
   - Intent classification
   - Strategy selection
   - RAG search
   - LLM generation
   - Lead scoring
   - Handoff alert check

9. **Send response**
   - Call Meta API with access_token + message
   - Store message in database
   - Update lead score if changed

10. **Return 200 OK immediately**
    - Don't wait for background tasks

---

## File Structure

```
server/
├── routes/
│   ├── webhooks.js          ← Webhook handler + signature verification
│   └── integrations.js      ← Connect/disconnect endpoints
├── services/whatsapp/
│   ├── router.js            ← Route webhooks to workspace
│   ├── sender.js            ← Send messages via Meta API
│   └── optout.js            ← Handle opt-outs
└── middleware/
    └── (existing auth, error handling)
```

---

## Key Patterns & Best Practices

### 1. Signature Verification (Security)

**Must verify every webhook**. This ensures:
- Only Meta can trigger our endpoints
- Prevents request tampering
- Prevents replay attacks

```javascript
// Always use constant-time comparison
crypto.timingSafeEqual(
  Buffer.from(providedSignature),
  Buffer.from(expectedSignature)
)
```

### 2. Workspace Routing Without Auth Token

**Problem**: Webhooks arrive without a user auth token.
**Solution**: Route by phone_number_id → workspace, then scope all queries to that workspace.

```javascript
// Security boundary: lookup integration
const integration = await supabase
  .from("integrations")
  .select("workspace_id, bot_id")
  .eq("meta_phone_number_id", phoneNumberId)
  .single();

// From here on, all queries use integration.workspace_id
```

### 3. 24-Hour Messaging Window

WhatsApp allows sending messages to customers:
- **Within 24h of their last message**: Always allowed
- **After 24h**: Only if they message again
- **Proactive notifications**: Only with special template approval

**Current implementation**:
- Check `isWithin24HourWindow(conversationId)` before sending
- Don't send if outside window
- This prevents Meta API rejections

**Future**: Implement template messages for proactive alerts (handoff, follow-up).

### 4. Opt-Out Compliance

WhatsApp requires respecting customer opt-outs:
- Listen for "STOP" keyword
- Mark lead as opted_out
- Never send to opted_out leads
- Log for audit trail

### 5. Immediate 200 Response

Always return 200 immediately:
```javascript
res.status(200).json({ success: true, message_id: ... });

// Don't wait for:
// - Lead scoring update
// - Handoff notification
// - Message storage
```

Why? Meta expects fast responses (<5s). Process async in background if needed.

### 6. Error Handling

Webhook errors should:
- Log to console
- Return appropriate HTTP status
- **Never crash**: Return 200 with error details for debugging

### 7. Database Isolation

Every query must include workspace_id:
```javascript
await supabase
  .from("messages")
  .insert({
    workspace_id: workspaceId,  // ← Always required
    conversation_id,
    role: "user",
    content: messageText,
  });
```

This prevents cross-workspace data leaks.

---

## Environment Variables

Required for WhatsApp integration:

```
WHATSAPP_WEBHOOK_VERIFY_TOKEN=<your-token>
WHATSAPP_WEBHOOK_SECRET=<your-secret>
WHATSAPP_API_VERSION=v18.0  (optional)
```

Get from: https://developers.facebook.com/apps

---

## Testing & Debugging

### Manual Testing with ngrok

```bash
# Terminal 1: Start server
npm run dev

# Terminal 2: Expose to internet
ngrok http 5000

# Terminal 3: Send test webhook
curl -X POST https://xxxxx.ngrok.io/api/webhooks/whatsapp \
  -H "Content-Type: application/json" \
  -H "X-Hub-Signature-256: sha256=..." \
  -d '{"entry": [...]}'
```

### Debug Logs

All webhook processing logs to console with `[webhook/whatsapp]` prefix. Watch for:
- Signature verification failures
- Integration lookup failures
- 24h window violations
- API errors from Meta

---

## Future Enhancements

### Phase N+1: Template Messages

Allow sending proactive notifications (e.g., handoff alerts) using approved templates.

```javascript
// Requires separate approval from Meta
const templateResult = await sendWhatsAppTemplate(
  phoneNumberId,
  accessToken,
  templateName, // Must be approved
  parameters
);
```

### Phase N+2: Media Messages

Send images, documents, etc. (not just text).

```javascript
const { sendMediaMessage } = require('./services/whatsapp/media.js');

await sendMediaMessage(phoneNumberId, accessToken, {
  type: 'image',
  url: 'https://example.com/image.jpg',
});
```

### Phase N+3: Handoff Workflows

When score ≥ 80:
- Send to human agent via chat tool (Slack, Teams)
- Create ticket in CRM
- Send customer notification that agent is joining

### Phase N+4: Encryption

Store `meta_access_token` encrypted:
```javascript
const encrypted = encrypt(token, process.env.ENCRYPTION_KEY);
const decrypted = decrypt(encrypted, process.env.ENCRYPTION_KEY);
```

### Phase N+5: Rate Limiting

Prevent abuse:
```javascript
const limiter = rateLimit({
  windowMs: 60000,
  max: 100, // 100 messages per minute per workspace
  keyGenerator: (req) => req.workspaceId,
});

app.use('/api/webhooks/whatsapp', limiter);
```

---

## Troubleshooting

### "Integration not found"
- Verify `meta_phone_number_id` in integrations table matches Meta webhook
- Check integration status = 'connected'

### "Invalid webhook signature"
- Verify `WHATSAPP_WEBHOOK_SECRET` is correct
- Verify webhook handler receives raw body (not parsed JSON)

### "Message outside 24h window"
- This is expected; don't send messages after 24h without new user message
- Customer needs to message first to reset window

### "Token expired"
- Meta access token has expired
- User must re-connect integration with fresh token

---

## Security Checklist

- [x] Verify webhook signature on every POST
- [x] Scope all queries to workspace_id
- [x] Don't expose phone_number_id in 404s
- [x] Use constant-time comparison for signatures
- [x] Validate payload structure before using
- [x] Handle partial/malformed webhooks gracefully
- [ ] Encrypt meta_access_token at rest (TODO)
- [ ] Rate-limit webhook endpoint (TODO)
- [ ] Audit log all handoffs (TODO)

---

## References

- [Meta WhatsApp Cloud API Docs](https://developers.facebook.com/docs/whatsapp/cloud-api/)
- [Webhook Signature Verification](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/verify-webhook)
- [24-Hour Messaging Window](https://developers.facebook.com/docs/whatsapp/pricing)

