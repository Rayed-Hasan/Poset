# Velora — Phase 8 & 9 Technical Specification

| Phase | Title | Theme | Status |
|---|---|---|---|
| **Phase 8** | Knowledge Core & RAG Ingestion | Async Data Processing & RAG Optimization | Pending |
| **Phase 9** | Full-Stack API Binding | The Great Integration & Production Hardening | Pending |

---

## 🏗️ Phase 8: Knowledge Core & RAG Ingestion

### 1. Objective
Transform the basic "upload and query" mechanism into a robust, multi-source, asynchronous knowledge ingestion engine. Ensure the AI has "memory" and "accuracy" through high-quality Retrieval-Augmented Generation (RAG).

### 2. Backend Development & Technologies
- **Async Workers (BullMQ + Redis)**: Document processing (PDF parsing, URL scraping) is moved to background jobs to prevent API timeouts.
- **Vector Store (pgvector)**: Implementation of **HNSW (Hierarchical Navigable Small World)** indexes for high-speed similarity search at scale.
- **Parsing Engine**:
  - `pdf-parse` for PDF extraction.
  - `mammoth` for DOCX files.
  - `cheerio` / `puppeteer` for URL scraping & sitemap crawling.
- **RAG Refinement**: Implementing a "Recursive Text Splitter" (512 token chunks / 64 token overlap) to preserve semantic context across chunk boundaries.

### 3. API Connections
- `POST /api/knowledge/upload`: Accepts `multipart/form-data`, saves to Supabase Storage, and pushes job to BullMQ.
- `POST /api/knowledge/url`: Accepts a URL, crawls site up to $N$ pages, and indexes content.
- `GET /api/knowledge/:id/status`: Real-time status tracking (pending → processing → ready → failed).
- `DELETE /api/knowledge/:id`: Atomic deletion of the document record, the file in storage, and all associated vector embeddings.

### 4. Security & Protection
- **Signed URLs**: Knowledge base files in Supabase Storage are private; accessed only via temporary signed URLs for parsing.
- **Row-Level Security (RLS)**: Strictly enforced at the `embeddings` table level. Every vector query is automatically scoped to the `workspace_id`.
- **Duplicate Prevention**: Content hashing (SHA-256) to prevent indexing the same file multiple times.

---

## 🔗 Phase 9: Full-Stack API Binding

### 1. Objective
Connect the "Precision Light" React frontend to the backend REST API, turning static mocks into a living, data-driven application.

### 2. Frontend Connection Strategy
- **Centralized API Client**: A unified `lib/api.js` using Axios with interceptors to handle JWT injection and `401 Unauthorized` redirects.
- **Data Hook Pattern (TanStack Query)**:
  - `useLeads()`: Fetches lead table data with pagination.
  - `useConversations()`: Powers the real-time Inbox.
  - `useWorkspace()`: Manages tenant context and limits.
- **State Management (Zustand)**: `authStore` to persist the user session and current workspace across refreshes.

### 3. Backend Hardening & API Connections
- **Auth Persistence**: Binding Supabase Auth events to the React lifecycle for seamless login/logout.
- **Dynamic Dashboard KPIs**:
  - `GET /api/dashboard/stats`: Aggregates lead counts, resolution rates, and sales agent scores.
- **Real-Time Engine (Supabase Realtime)**:
  - Subscribing to the `messages` table filtered by `workspace_id` to update the Inbox instantly without polling.
- **Stripe Billing Lifecycle**:
  - `POST /api/billing/checkout`: Generates Stripe hosted checkout URLs.
  - `POST /api/webhooks/stripe`: Updates workspace plan/status upon payment success/failure.

### 4. Security & Error-Free Protection
- **Standardized Error Boundaries**: A global React Error Boundary to prevent "white screen" on API failures.
- **API Rate Limiting**: Upstash Redis implementation to enforce plan-based limits (e.g., 500 requests/min for Growth).
- **Zod Validation**: Strict schema validation on *both* frontend (React Hook Form) and backend (Express Middleware) to ensure data integrity.
- **CSRF Protection**: Implementation of `csurf` or equivalent if using session cookies; otherwise, standard JWT verification.
- **Global Error Handler**: Express middleware that masks internal stack traces from the client while logging them to Sentry.

---

## 🛠️ Combined Tech Stack for Phases 8 & 9
- **Database**: Supabase (PostgreSQL + pgvector).
- **Storage**: Supabase Storage (Private Buckets).
- **Caching/Queuing**: Upstash Redis + BullMQ.
- **AI Gateway**: OpenRouter (GPT-4o-mini).
- **Billing**: Stripe API + Webhooks.
- **Real-time**: Supabase Realtime (Websocket).
- **Frontend**: Vite + React + TanStack Query + Zustand.

---

## ✅ Success Criteria for Completion
1. **Zero Hallucination**: Bot only answers from the "Ready" documents in the Knowledge Base.
2. **Instant Inbox**: Messages appear in the Dashboard Inbox < 500ms after they are sent.
3. **Automated CRM**: Leads are created and scored automatically with no manual entry.
4. **Secure Isolation**: Data from Workspace A never appears in Workspace B, even in RAG context.
