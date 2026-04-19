import swaggerJsdoc from "swagger-jsdoc";
import swaggerUi from "swagger-ui-express";

const definition = {
  openapi: "3.0.3",
  info: {
    title: "Velora API",
    version: "2.0.0",
    description: "Production API for Velora multi-tenant AI sales and support platform.",
  },
  servers: [
    { url: "http://localhost:5000/api/v1", description: "Local (v1)" },
    { url: "https://api.velora.app/api/v1", description: "Production (v1)" },
    { url: "http://localhost:5000/api", description: "Local (Legacy)" },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
      },
      workspaceHeader: {
        type: "apiKey",
        in: "header",
        name: "x-workspace-id",
      },
      botApiKey: {
        type: "apiKey",
        in: "header",
        name: "x-bot-api-key",
      },
    },
    schemas: {
      HealthResponse: {
        type: "object",
        properties: {
          status: { type: "string" },
          timestamp: { type: "string", format: "date-time" },
        },
      },
      DashboardMessageRequest: {
        type: "object",
        required: ["message", "bot_id"],
        properties: {
          message: { type: "string" },
          bot_id: { type: "string", format: "uuid" },
          conversation_id: { type: "string", format: "uuid" },
        },
      },
      RotateApiKeyResponse: {
        type: "object",
        properties: {
          message: { type: "string" },
          new_api_key: { type: "string" },
        },
      },
    },
  },
  paths: {
    "/health": {
      get: {
        summary: "Service health check",
        tags: ["Health"],
        responses: {
          200: {
            description: "Service is healthy",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/HealthResponse" },
              },
            },
          },
        },
      },
    },
    "/health/live": {
      get: {
        summary: "Liveness probe",
        tags: ["Health"],
        responses: {
          200: { description: "Process is alive" },
        },
      },
    },
    "/health/ready": {
      get: {
        summary: "Readiness probe",
        tags: ["Health"],
        responses: {
          200: { description: "Dependencies are ready" },
          503: { description: "Dependencies are unavailable" },
        },
      },
    },
    "/api/bots": {
      get: {
        summary: "List bots in workspace",
        tags: ["Bots"],
        security: [{ bearerAuth: [] }, { workspaceHeader: [] }],
        responses: {
          200: { description: "Bots retrieved" },
        },
      },
      post: {
        summary: "Create bot",
        tags: ["Bots"],
        security: [{ bearerAuth: [] }, { workspaceHeader: [] }],
        responses: {
          201: { description: "Bot created" },
        },
      },
    },
    "/api/bots/{id}/rotate-keys": {
      post: {
        summary: "Rotate bot API key",
        tags: ["Bots"],
        security: [{ bearerAuth: [] }, { workspaceHeader: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          200: {
            description: "API key rotated",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RotateApiKeyResponse" },
              },
            },
          },
          403: { description: "Insufficient role" },
          404: { description: "Bot not found" },
        },
      },
    },
    "/api/message": {
      post: {
        summary: "Send dashboard message",
        tags: ["Message"],
        security: [{ bearerAuth: [] }, { workspaceHeader: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/DashboardMessageRequest" },
            },
          },
        },
        responses: {
          200: { description: "AI response generated" },
          400: { description: "Validation or security rejection" },
        },
      },
    },
    "/api/message/widget": {
      post: {
        summary: "Send widget message",
        tags: ["Message"],
        security: [{ botApiKey: [] }],
        responses: {
          200: { description: "AI response generated" },
          401: { description: "Invalid bot API key" },
        },
      },
    },
    "/api/webhooks/whatsapp": {
      post: {
        summary: "Receive WhatsApp webhook",
        tags: ["Webhooks"],
        responses: {
          200: { description: "Webhook accepted" },
          401: { description: "Invalid signature" },
        },
      },
    },
  },
};

const options = {
  definition,
  apis: ["./routes/*.js"],
};

export const swaggerSpec = swaggerJsdoc(options);
export const swaggerMiddleware = swaggerUi.serve;
export const swaggerSetup = swaggerUi.setup(swaggerSpec, {
  explorer: true,
  customSiteTitle: "Velora API Docs",
});
