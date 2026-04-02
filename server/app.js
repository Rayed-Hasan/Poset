// =============================================================================
// Velora — Express App Setup
// server/app.js
//
// Creates and configures the Express application.
// Exports `app` for use by index.js (server start) and tests.
// =============================================================================

import express from "express";
import cors from "cors";
import { apiLimiter } from "./middleware/rateLimit.js";
import { notFoundHandler, globalErrorHandler } from "./middleware/errorHandler.js";

// Routes
import workspaceRoutes from "./routes/workspaces.js";
import botRoutes from "./routes/bots.js";
import messageRoutes from "./routes/message.js";
import knowledgeRoutes from "./routes/knowledge.js";
import webhookRoutes from "./routes/webhooks.js";
import integrationRoutes from "./routes/integrations.js";

// =============================================================================
// App Initialization
// =============================================================================

const app = express();

const {
  NODE_ENV = "development",
  ALLOWED_ORIGIN = "http://localhost:5173",
} = process.env;

// --- CORS ---
const corsOptions = {
  origin: NODE_ENV === "production" ? ALLOWED_ORIGIN : "*",
  methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "x-workspace-id", "x-bot-api-key"],
};
app.use(cors(corsOptions));

// --- Raw body for webhook signature verification ---
app.use((req, res, next) => {
  if (req.path === "/api/webhooks/whatsapp") {
    express.raw({ type: "application/json" })(req, res, next);
  } else {
    next();
  }
});

// --- Body parsing ---
app.use(express.json({ limit: "50kb" }));

// --- Global rate limiter ---
app.use(apiLimiter);

// --- Request logger (dev only) ---
if (NODE_ENV === "development") {
  app.use((req, _res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
  });
}

// =============================================================================
// Health Check
// =============================================================================

app.get("/", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "Velora API",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  });
});

// =============================================================================
// API Routes
// =============================================================================

app.use("/api/workspaces", workspaceRoutes);
app.use("/api/bots", botRoutes);
app.use("/api/message", messageRoutes);
app.use("/api/knowledge", knowledgeRoutes);
app.use("/api/webhooks", webhookRoutes);
app.use("/api/integrations", integrationRoutes);

// =============================================================================
// Error Handling (must be AFTER all routes)
// =============================================================================

app.use(notFoundHandler);
app.use(globalErrorHandler);

export default app;
