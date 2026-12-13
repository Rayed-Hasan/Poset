# =============================================================================
# Poset API - Dockerfile
# Multi-stage build for minimal production image
# =============================================================================

FROM node:22-alpine AS base
WORKDIR /app
RUN apk upgrade --no-cache && apk add --no-cache dumb-init

# --- Dependencies ---
FROM base AS deps
COPY server/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# --- Production image ---
FROM base AS production
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY server/ .

# The runtime does not need npm/npx; removing them drops a vulnerable tar copy from the final image.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
  /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack

# Drop root privileges
USER node

EXPOSE 5000

# Use dumb-init as PID 1 for proper signal handling
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "index.js"]

# Health check for container orchestrators
HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:5000/health/live || exit 1
