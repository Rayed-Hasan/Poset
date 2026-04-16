# Production-Grade Armor & Scale — Implementation Plan

This document outlines the step-by-step technical blueprint to transition Velora from a "feature-complete MVP" to an "industry-grade, highly resilient SaaS Platform" capable of surviving a viral launch week without buckling under support tickets.

## User Review Required

> [!WARNING]
> Implementing these changes will require a temporary freeze on adding new net-new business features. You must review the phases below and approve before we begin execution.

> [!IMPORTANT]
> **Rate Limiting Review Result:** I reviewed your `express-rate-limit` setup in `server/middleware/rateLimit.js`. The logic is excellent (you correctly separated API, Message, Auth, and Register limits). **However, it is missing two critical things:** 
> 1. A `webhookLimiter` to protect you from Meta Webhook floods.
> 2. `rate-limit-redis` backing. Currently, limits are stored in Node RAM. If you scale to 2+ servers during a viral week, the rate limit resets across servers. We must hook it up to Redis to make it global.

---

## Proposed Changes

### Phase 1: Observability & Confidence (Stop the Bleeding)
*If we cannot see the errors, we cannot fix them. If we have no tests, we cannot trust our changes.*

#### [MODIFY] [server/package.json](file:///c:/Users/INDIA/OneDrive/Desktop/velora/server/package.json)
- Add `@sentry/node`, `pino`, `pino-http`, and `vitest`.

#### [NEW] [server/lib/logger.js](file:///c:/Users/INDIA/OneDrive/Desktop/velora/server/lib/logger.js)
- Instantiate Pino to replace `console.log` system-wide, outputting structured JSON for Datadog/BetterStack.

#### [NEW] [server/lib/sentry.js](file:///c:/Users/INDIA/OneDrive/Desktop/velora/server/lib/sentry.js)
- Initialize Sentry for unhandled rejections, memory leaks, and performance tracing across routes.

#### [NEW] [server/tests/setup.js](file:///c:/Users/INDIA/OneDrive/Desktop/velora/server/tests/setup.js)
- Establish the Vitest testing harness to achieve the 90% coverage goal, starting with the `triggerService.js` and `message.js` critical paths.

---

### Phase 2: Security & Scale (Surviving identifying the Viral Week)
*Attackers and traffic spikes will target your LLM endpoints to drain credits.*

#### [MODIFY] [server/middleware/rateLimit.js](file:///c:/Users/INDIA/OneDrive/Desktop/velora/server/middleware/rateLimit.js)
- Implement `rate-limit-redis` store connection using your existing ioredis setup.
- Add `webhookLimiter` (100 req/min) for Meta callbacks.

#### [MODIFY] [server/workers/queue.js](file:///c:/Users/INDIA/OneDrive/Desktop/velora/server/workers/queue.js)
- Implement exponential backoff deeply in BullMQ to handle OpenRouter API 429s (Rate Limits) gracefully without failing.

---

### Phase 3: Frontend Resilience (The "Zero-Blank-Screen" Guarantee)
*Users should never see a blank screen if the backend fails.*

#### [NEW] [client/src/components/ui/ErrorBoundary.jsx](file:///c:/Users/INDIA/OneDrive/Desktop/velora/client/src/components/ui/ErrorBoundary.jsx)
- Wrap the main `<App />` layout. Catches React crashes and displays a beautiful "Something went wrong" SVG with a "Reload Dashboard" button.

#### [MODIFY] [client/src/pages/dashboard/Overview.jsx](file:///c:/Users/INDIA/OneDrive/Desktop/velora/client/src/pages/dashboard/Overview.jsx)
- (And all other pages). Replace native loading spinners with Skeleton Loaders (gray pulsing boxes matching the UI shapes) so the app feels instantly responsive while waiting for `fetch`.

#### [MODIFY] [client/src/hooks/useRealtime.js](file:///c:/Users/INDIA/OneDrive/Desktop/velora/client/src/hooks/useRealtime.js)
- Subscribe to Supabase Realtime for the `messages` and `leads` tables. When a webhook hits the DB, the frontend UI instantly reflects the new lead without requiring a manual browser refresh.

---

### Phase 4: Automation Engine v2.0 (Industry-Grade Visual Node Canvas)
*Transition from IFTTT to a True Drag-and-Drop Workflow Builder.*

#### [MODIFY] [client/package.json](file:///c:/Users/INDIA/OneDrive/Desktop/velora/client/package.json)
- Install `@xyflow/react` (React Flow) for the graphical node engine.

#### [MODIFY] [client/src/pages/dashboard/Automation.jsx](file:///c:/Users/INDIA/OneDrive/Desktop/velora/client/src/pages/dashboard/Automation.jsx)
- Completely rebuild the UI around a `ReactFlow` Provider.
- Implement draggable Trigger Nodes, Condition Nodes (Branching), and Action Nodes (Slack, Email).

#### [MODIFY] [server/services/automation/triggerService.js](file:///c:/Users/INDIA/OneDrive/Desktop/velora/server/services/automation/triggerService.js)
- Adjust the backend logic model so instead of evaluating flat arrays, it steps through graphical Directed Acyclic Graphs (DAGs—representing the user's nodes).

---

### Phase 5: The Dummy-Proof "Speed of Light" Widget
*The embedded widget must not slow down your clients' websites.*

#### [NEW] [client/widget/build.js](file:///c:/Users/INDIA/OneDrive/Desktop/velora/client/widget/build.js)
- Isolate the widget from the main React app. Build it using Vanilla JS or Preact via a custom Vite config to ensure the bundle size is < 50kb.

#### [MODIFY] [client/src/pages/dashboard/ChannelsPage.jsx](file:///c:/Users/INDIA/OneDrive/Desktop/velora/client/src/pages/dashboard/ChannelsPage.jsx)
- Provide a literal 1-click `<script>` tag copy button.
- Implement a "Test Widget Status" button that pings their domain to confirm it's installed correctly without them opening a support ticket.

---

## Verification Plan

### Automated Tests
- Run `vitest run --coverage` to visually verify > 90% metrics on the core RAG and routing modules.
- Run `loadtest -n 1000 -c 100` against the Webhook endpoint to ensure Redis rate limiting holds the line and rejects excess cleanly.

### Manual Verification
- Simulate a total database outage and verify the Frontend gracefully degrades to Skeleton Loaders and Error Boundaries rather than crashing.
- Build the Widget CDN file and verify total network footprint is under 50KB in the Chrome Network tab.
- Drag and connect nodes in the new React Flow canvas, trigger the rule, and observe the successful BullMQ execution.
