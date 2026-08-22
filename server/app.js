// =============================================================================
// poset — Express App Setup
// server/app.js
//
// Creates and configures the Express application.
// Exports `app` for use by index.js (server start) and tests.
// =============================================================================

import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import { apiLimiter, publicApiLimiter } from "./middleware/rateLimit.js";
import { notFoundHandler, globalErrorHandler } from "./middleware/errorHandler.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { csrfProtection } from "./middleware/csrf.js";
import { securityAuditLogger } from "./middleware/securityAudit.js";
import { sanitizeInput } from "./middleware/inputSanitization.js";
import { metricsMiddleware, metricsEndpoint } from "./middleware/metrics.js";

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
import auditLogRoutes from "./routes/auditLogs.js";
import widgetRoutes from "./routes/widget.js";
import publicRoutes from "./routes/public.js";
import healthRoutes from "./routes/health.js";
import authRoutes from "./routes/auth.js";
import authMfaRoutes from "./routes/authMfa.js";
import { deprecationMiddleware } from "./middleware/deprecation.js";
import { swaggerMiddleware, swaggerSetup, swaggerSpec } from "./lib/swagger.js";


// =============================================================================
// App Initialization
// =============================================================================

const app = express();

const {
  NODE_ENV = "development",
  ALLOWED_ORIGIN = "http://localhost:5173",
  ENABLE_API_DOCS = "",
} = process.env;

const exposeApiDocs =
  NODE_ENV !== "production" || ENABLE_API_DOCS === "true" || ENABLE_API_DOCS === "1";

// --- Request logging (Production Grade) ---
app.use(requestLogger);

// --- Security audit logging ---
app.use(securityAuditLogger);

// --- Input sanitization ---
app.use(sanitizeInput);

// --- Security headers ---
app.use(
  helmet({
    contentSecurityPolicy: NODE_ENV === "production" ? {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "https://*.supabase.co"],
        connectSrc: ["'self'", "https://*.supabase.co", "https://*.openrouter.ai"],
        imgSrc: ["'self'", "data:", "https://*.supabase.co"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        fontSrc: ["'self'", "data:"],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: [],
        frameAncestors: ["'none'"],
      },
    } : false,
    crossOriginEmbedderPolicy: false,
    hsts: NODE_ENV === "production" ? {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    } : false,
    noSniff: NODE_ENV === "production",
    referrerPolicy: NODE_ENV === "production" ? { policy: "strict-origin-when-cross-origin" } : false,
    xssFilter: NODE_ENV === "production",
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

// --- API docs (disabled in production unless ENABLE_API_DOCS=true) ---
if (exposeApiDocs) {
  app.get("/api-docs.json", (_req, res) => {
    res.status(200).json(swaggerSpec);
  });
  app.use("/api-docs", swaggerMiddleware, swaggerSetup);
}

// --- Global rate limiter ---
app.use(apiLimiter);

// --- Metrics middleware ---
app.use(metricsMiddleware);

// --- Metrics endpoint (unauthenticated, for Prometheus scraping) ---
app.get("/metrics", metricsEndpoint);

// --- CSRF protection for state-changing operations ---
if (NODE_ENV === 'production') {
  app.use(csrfProtection);
}

// =============================================================================
// Health Check
// =============================================================================

app.get("/", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "poset API",
    version: "2.0.0",
    timestamp: new Date().toISOString(),
  });
});

// =============================================================================
// API Routes
// =============================================================================

// Define canonical V1 routes
const v1Router = express.Router();

v1Router.use("/health", healthRoutes);
v1Router.use("/auth", authRoutes);
v1Router.use("/auth/mfa", authMfaRoutes);
v1Router.use("/workspaces", workspaceRoutes);
v1Router.use("/bots", botRoutes);
v1Router.use("/message", messageRoutes);
v1Router.use("/knowledge", knowledgeRoutes);
v1Router.use("/webhooks", webhookRoutes);
v1Router.use("/integrations", integrationRoutes);
v1Router.use("/dashboard", dashboardRoutes);
v1Router.use("/conversations", conversationRoutes);
v1Router.use("/leads", leadRoutes);
v1Router.use("/billing", billingRoutes);
v1Router.use("/automation", automationRoutes);
v1Router.use("/reports", reportRoutes);
v1Router.use("/audit-logs", auditLogRoutes);
v1Router.use("/public", publicApiLimiter, publicRoutes);
v1Router.use("/widget", publicApiLimiter, widgetRoutes);

// Mount Canonical V1 API
app.use("/api/v1", v1Router);

// Mount Legacy API with Deprecation Headers
app.use("/api", deprecationMiddleware, v1Router);

// =============================================================================
// Error Handling (must be AFTER all routes)
// =============================================================================

app.use(notFoundHandler);
app.use(globalErrorHandler);

export default app;
