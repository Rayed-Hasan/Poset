# Velora — API Documentation

| Version | v1 | Base URL | `https://api.velora.app/api/v1` |
|---|---|---|---|

> All authenticated endpoints require `Authorization: Bearer <jwt_token>` header.  
> Public endpoints (widget) use `X-Bot-Key: <bot_api_key>` header.

---

## Authentication

### POST `/auth/signup`
Create a new user account.

**Request**
```json
{
  "email": "ray@example.com",
  "password": "securePassword123",
  "full_name": "Ray Kumar"
}
```

**Response `201`**
```json
{
  "user": { "id": "uuid", "email": "ray@example.com" },
  "message": "Verification email sent."
}
```

**Errors:** `400` invalid input · `409` email already exists

---

### POST `/auth/login`
```json
{ "email": "ray@example.com", "password": "securePassword123" }
```

**Response `200`**
```json
{
  "access_token": "eyJ...",
  "refresh_token": "eyJ...",
  "expires_in": 3600
}
```

---

## Workspaces

### POST `/workspaces`
Create a workspace. Called during onboarding.

**Auth:** Bearer token

**Request**
```json
{
  "name": "Acme Store",
  "slug": "acme-store"
}
```

**Response `201`**
```json
{
  "id": "uuid",
  "name": "Acme Store",
  "slug": "acme-store",
  "plan": "starter",
  "created_at": "2025-03-01T10:00:00Z"
}
```

---

### GET `/workspaces/:id`
Get workspace details including plan and usage.

**Response `200`**
```json
{
  "id": "uuid",
  "name": "Acme Store",
  "plan": "growth",
  "conversation_count_this_month": 847,
  "plan_limits": {
    "conversations": 3000,
    "bots": 3,
    "documents": 200
  }
}
```

---

## Bots

### POST `/bots`
Create a new AI bot.

**Auth:** Bearer token · **Role:** Admin or Member

**Request**
```json
{
  "workspace_id": "uuid",
  "name": "Acme Support Bot",
  "persona_prompt": "You are a friendly support agent for Acme Store...",
  "fallback_message": "Let me connect you with a team member."
}
```

**Response `201`**
```json
{
  "id": "uuid",
  "name": "Acme Support Bot",
  "api_key": "vk_bot_a1b2c3d4e5f6...",
  "is_active": true
}
```

> `api_key` shown only once. Store it securely.

---

### PUT `/bots/:id`
Update bot configuration.

**Request** (partial update supported)
```json
{
  "name": "Updated Bot Name",
  "persona_prompt": "Updated persona...",
  "widget_config": {
    "primaryColor": "#FF6363",
    "greeting": "Hey! Need help?",
    "position": "bottom-left"
  }
}
```

---

## Chat (Public — Widget Endpoint)

### POST `/message`
Core chat endpoint. Called by the embedded widget and WhatsApp handler.

**Auth:** `X-Bot-Key: <bot_api_key>` (public, bot-scoped)

**Request**
```json
{
  "message": "What are your pricing plans?",
  "bot_id": "uuid",
  "visitor_id": "anon-uuid-stored-in-localStorage",
  "channel": "web_widget",
  "conversation_history": [
    { "role": "user", "content": "Hello" },
    { "role": "assistant", "content": "Hi! How can I help?" }
  ]
}
```

**Response `200`**
```json
{
  "reply": "Our plans start at ₹1,299/month for the Starter plan...",
  "conversation_id": "uuid",
  "lead_captured": false
}
```

**Errors:** `400` missing fields · `422` invalid UUID · `429` rate limit · `500` AI error

---

## Knowledge Base

### POST `/knowledge/upload`
Upload a document to a bot's knowledge base.

**Auth:** Bearer token · **Content-Type:** `multipart/form-data`

**Form Fields:**
| Field | Type | Required |
|---|---|---|
| `file` | File (PDF/DOCX/TXT/CSV) | Yes |
| `bot_id` | UUID | Yes |

**Response `202`** (async processing)
```json
{
  "id": "uuid",
  "file_name": "product-catalog.pdf",
  "status": "processing",
  "message": "Document is being indexed. Check status via GET /knowledge/:id"
}
```

---

### POST `/knowledge/url`
Ingest a URL or sitemap.

**Request**
```json
{
  "url": "https://mystore.com/faq",
  "bot_id": "uuid",
  "max_pages": 50
}
```

**Response `202`**
```json
{
  "id": "uuid",
  "source_url": "https://mystore.com/faq",
  "status": "processing"
}
```

---

### GET `/knowledge/:botId`
List all knowledge base documents for a bot.

**Response `200`**
```json
{
  "documents": [
    {
      "id": "uuid",
      "file_name": "product-catalog.pdf",
      "source_type": "pdf",
      "status": "ready",
      "chunk_count": 47,
      "created_at": "2025-03-01T10:00:00Z"
    }
  ],
  "total": 12,
  "limit": 50
}
```

---

### DELETE `/knowledge/:id`
Remove a document and all its embeddings.

**Response `200`**
```json
{ "message": "Document and embeddings deleted successfully." }
```

---

## Conversations

### GET `/conversations`
List conversations for a workspace.

**Query Params:**
| Param | Type | Description |
|---|---|---|
| `bot_id` | UUID | Filter by bot |
| `status` | string | active / resolved / handed_off |
| `channel` | string | web_widget / whatsapp |
| `limit` | int | Default 20, max 100 |
| `cursor` | string | Cursor for pagination |

**Response `200`**
```json
{
  "conversations": [
    {
      "id": "uuid",
      "visitor_id": "anon-uuid",
      "channel": "whatsapp",
      "status": "active",
      "sales_stage": "consideration",
      "last_message_at": "2025-03-01T14:30:00Z",
      "lead_id": "uuid"
    }
  ],
  "next_cursor": "eyJ...",
  "has_more": true
}
```

---

### GET `/conversations/:id/messages`
Get full message thread for a conversation.

**Response `200`**
```json
{
  "conversation_id": "uuid",
  "messages": [
    { "role": "user", "content": "What's the price?", "created_at": "..." },
    { "role": "assistant", "content": "Our plans start at...", "intent": "price_check", "created_at": "..." }
  ]
}
```

---

### PATCH `/conversations/:id`
Update conversation status (takeover, resolve, etc.)

**Request**
```json
{ "status": "handed_off" }
```

---

## CRM — Leads

### GET `/leads`
List leads with filtering and pagination.

**Query Params:** `status`, `tag`, `channel`, `score_min`, `score_max`, `date_from`, `date_to`, `search`, `limit`, `cursor`

**Response `200`**
```json
{
  "leads": [
    {
      "id": "uuid",
      "name": "Sarah Khan",
      "email": "sarah@example.com",
      "phone": "+91 9876543210",
      "channel": "whatsapp",
      "status": "qualified",
      "score": 82,
      "tags": ["high-intent", "pricing-asked"],
      "created_at": "2025-03-01T12:00:00Z"
    }
  ],
  "total": 148,
  "next_cursor": "eyJ..."
}
```

---

### PATCH `/leads/:id`
Update lead record (status, tags, notes, score).

**Request**
```json
{
  "status": "contacted",
  "tags": ["followed-up"],
  "score": 65
}
```

---

### POST `/leads/:id/notes`
Add a note to a lead.

**Request**
```json
{ "content": "Called Sarah — very interested in Growth plan. Follow up Monday." }
```

---

### GET `/leads/export`
Export leads as CSV.

**Query Params:** Same filters as GET `/leads`  
**Response:** `Content-Type: text/csv`

---

## WhatsApp Integration

### POST `/integrations/whatsapp/connect`
Initiate WhatsApp Business API connection.

**Request**
```json
{
  "bot_id": "uuid",
  "meta_access_token": "EAAGm...",
  "meta_waba_id": "1234567890",
  "meta_phone_number_id": "0987654321"
}
```

**Response `200`**
```json
{
  "integration_id": "uuid",
  "status": "connected",
  "phone_number": "+91 98765 43210"
}
```

---

### DELETE `/integrations/whatsapp/:id`
Disconnect WhatsApp integration.

---

### POST `/webhooks/whatsapp` *(Public — Meta webhook receiver)*
Receives inbound WhatsApp messages from Meta.  
Verified via `X-Hub-Signature-256` header.

**Meta Webhook Payload (abbreviated):**
```json
{
  "entry": [{
    "changes": [{
      "value": {
        "metadata": { "phone_number_id": "0987654321" },
        "messages": [{
          "from": "919876543210",
          "text": { "body": "What's your price?" },
          "id": "wamid.xxxx"
        }]
      }
    }]
  }]
}
```

**Response `200`** `{ "status": "ok" }` *(Must reply within 5s)*

---

## Billing

### GET `/billing/plan`
Get current plan and usage.

**Response `200`**
```json
{
  "plan": "growth",
  "status": "active",
  "next_billing_date": "2025-04-01",
  "usage": {
    "conversations": { "used": 1847, "limit": 3000 },
    "bots": { "used": 2, "limit": 3 },
    "documents": { "used": 34, "limit": 200 }
  }
}
```

---

### POST `/billing/upgrade`
Upgrade to a higher plan.

**Request**
```json
{ "new_plan": "pro" }
```

---

### GET `/billing/invoices`
List billing invoices.

**Response `200`**
```json
{
  "invoices": [
    {
      "id": "in_razorpay_xxx",
      "amount": 129900,
      "currency": "inr",
      "status": "paid",
      "date": "2025-03-01",
      "pdf_url": "https://razorpay.com/invoice/..."
    }
  ]
}
```

---

## Error Reference

| HTTP Status | Code | Meaning |
|---|---|---|
| 400 | BAD_REQUEST | Missing or invalid fields |
| 401 | UNAUTHORIZED | Invalid or expired token |
| 403 | FORBIDDEN | Insufficient role permissions |
| 404 | NOT_FOUND | Resource not found |
| 409 | CONFLICT | Duplicate resource (email, slug) |
| 422 | VALIDATION_ERROR | Schema validation failed |
| 429 | RATE_LIMITED | Too many requests |
| 500 | INTERNAL_ERROR | Server error (check logs) |
| 503 | AI_UNAVAILABLE | OpenRouter API down |

---

## Rate Limits

| Plan | Limit |
|---|---|
| Starter | 100 requests/minute |
| Growth | 500 requests/minute |
| Pro | 2,000 requests/minute |
| Widget (public) | 30 requests/minute per visitor_id |

Headers returned on every response:
```
X-RateLimit-Limit: 500
X-RateLimit-Remaining: 498
X-RateLimit-Reset: 1711900800
```
