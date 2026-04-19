// =============================================================================
// Velora — Express App Setup
// server/app.js
//
// Creates and configures the Express application.
// Exports `app` for use by index.js (server start) and tests.
// =============================================================================

import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import { apiLimiter } from "./middleware/rateLimit.js";
import { notFoundHandler, globalErrorHandler } from "./middleware/errorHandler.js";
import { requestLogger } from "./middleware/requestLogger.js";

// Routes
import workspaceRoutes from "./routes/workspaces.js";
import botRoutes from "./routes/bots.js";
import messageRoutes from "./routes/message.js";
import knowledgeRoutes from "./routes/knowledge.js";
import webhookRoutes from "./routes/webhooks.js";
import integrationRoutes from "./routes/integrations.js";
import dashboardRoutes from "./routes/dashboard.js";
import conversationRoutes from "./routes/conversations.js";
import leadRoutes from "./routes/leads.js";
import billingRoutes from "./routes/billing.js";
import automationRoutes from "./routes/automation.js";
import reportRoutes from "./routes/reports.js";
import widgetRoutes from "./routes/widget.js";
import publicRoutes from "./routes/public.js";
import healthRoutes from "./routes/health.js";
import authRoutes from "./routes/auth.js";
import { swaggerMiddleware, swaggerSetup, swaggerSpec } from "./lib/swagger.js";


// =============================================================================
// App Initialization
// =============================================================================

const app = express();

const {
  NODE_ENV = "development",
  ALLOWED_ORIGIN = "http://localhost:5173",
} = process.env;

// --- Request logging (Production Grade) ---
app.use(requestLogger);

// --- Security headers ---
app.use(
  helmet({
    contentSecurityPolicy: false, // Let frontend handle CSP
    crossOriginEmbedderPolicy: false,
  })
);

// --- CORS ---
const corsOptions = {
  origin: NODE_ENV === "production" ? ALLOWED_ORIGIN : "*",
  methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "x-workspace-id", "x-bot-api-key"],
};
app.use(cors(corsOptions));

// Raw body for Razorpay webhook verification (must come BEFORE JSON parser)
app.use("/api/billing/webhook", (req, _res, next) => {
  next();
});

// --- Static Files ---
import path from "path";
import { fileURLToPath } from "url";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.use(express.static(path.join(__dirname, "public")));

// --- Body parsing ---
// Capture rawBody globally for webhook signature verification (except Razorpay route)
const jsonParser = express.json({
  limit: "50kb",
  verify: (req, _res, buf) => {
    req.rawBody = buf;
  },
});

const urlencodedParser = express.urlencoded({ extended: true, limit: "50kb" });

app.use((req, res, next) => {
  if (req.path === "/api/billing/webhook") return next();
  return jsonParser(req, res, next);
});

app.use((req, res, next) => {
  if (req.path === "/api/billing/webhook") return next();
  return urlencodedParser(req, res, next);
});

// --- Response compression ---
app.use(compression({ threshold: 1024 }));

// --- Health routes (unauthed + unthrottled) ---
app.use("/health", healthRoutes);

// --- API docs ---
app.get("/api-docs.json", (_req, res) => {
  res.status(200).json(swaggerSpec);
});
app.use("/api-docs", swaggerMiddleware, swaggerSetup);

// --- Global rate limiter ---
app.use(apiLimiter);

// =============================================================================
// Health Check
// =============================================================================

app.get("/", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "Velora API",
    version: "2.0.0",
    timestamp: new Date().toISOString(),
  });
});

// =============================================================================
// API Routes
// =============================================================================

// API Routes
app.use("/api/workspaces", workspaceRoutes);
app.use("/api/bots", botRoutes);
app.use("/api/message", messageRoutes);
app.use("/api/knowledge", knowledgeRoutes);
app.use("/api/webhooks", webhookRoutes);
app.use("/api/integrations", integrationRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/leads", leadRoutes);
app.use("/api/billing", billingRoutes);
app.use("/api/automation", automationRoutes);
app.use("/api/reports", reportRoutes);

// Public API
app.use("/api/widget", widgetRoutes);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1", publicRoutes);


// =============================================================================
// Error Handling (must be AFTER all routes)
// =============================================================================

app.use(notFoundHandler);
app.use(globalErrorHandler);

export default app;
