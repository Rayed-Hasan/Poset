# =============================================================================
# Velora API - Dockerfile
# Multi-stage build for minimal production image
# =============================================================================

FROM node:20-alpine AS base
WORKDIR /app
RUN apk add --no-cache dumb-init

# --- Dependencies ---
FROM base AS deps
COPY server/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# --- Production image ---
FROM base AS production
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY server/ .

# Drop root privileges
USER node

EXPOSE 5000

# Use dumb-init as PID 1 for proper signal handling
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "index.js"]

# Health check for container orchestrators
HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:5000/health/live || exit 1
