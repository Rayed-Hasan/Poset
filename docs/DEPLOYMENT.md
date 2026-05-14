# Deployment Guide

## Overview

Velora backend deploys from `main` to Oracle Cloud VM using Docker.
The deployment workflow performs:

1. Build new image tagged with commit SHA.
2. Replace running container with new image.
3. Run health checks against `/health/live`.
4. Automatically rollback to previous image if health checks fail.

## Auto Deploy Trigger

- Workflow: `.github/workflows/deploy.yml`
- Trigger: push to `main`
- Manual trigger: `workflow_dispatch`

## Environment Requirements

Set these GitHub Actions secrets:

- `ORACLE_HOST`
- `ORACLE_USER`
- `ORACLE_SSH_PRIVATE_KEY`
- `ORACLE_APP_DIR`
- `ORACLE_ENV_FILE` (optional; defaults to `/etc/velora/server.env`)

## Zero-Downtime Deployment Strategy

### Blue-Green Architecture

Velora uses a **blue-green deployment** pattern with automated health-check rollback:

```
                   ┌──────────────────┐
                   │   Load Balancer  │
                   │    / Nginx       │
                   └────────┬─────────┘
                            │
              ┌─────────────┼─────────────┐
              │                           │
     ┌────────▼────────┐        ┌─────────▼───────┐
     │  Blue (Current) │        │  Green (New)     │
     │  velora-backend │        │  velora-backend  │
     │  :5000          │        │  -green :5001    │
     └─────────────────┘        └─────────────────┘
```

**Steps:**

1. **Build** new Docker image tagged with commit SHA
2. **Deploy Green**: Start new container on alternate port (5001)
3. **Health Probe**: Poll `/health/live` for up to 60 seconds
4. **Cutover**: If green is healthy, stop blue; rename green → blue on port 5000
5. **Rollback**: If green fails health checks, stop it and keep blue running

### Deployment via Makefile

```bash
# Blue-green deployment (local/staging)
make deploy-blue-green

# Production deployment (via GitHub Actions)
make deploy

# Rollback simulation
make rollback
```

### Deployment via GitHub Actions

The `deploy.yml` workflow handles production deployments:

```bash
# Trigger manually with rollback simulation
gh workflow run deploy.yml --ref main -f test_rollback=true
```

## Rollback Strategy

Rollback is automatic when deployment health check fails:

1. Capture currently running image from existing container.
2. Deploy new container image.
3. Probe `/health/live` repeatedly (20 retries × 3s = 60s max).
4. If probes fail:
   - Stop failed container.
   - Restart container from previously running image.
   - Mark workflow failed.

### Manual Rollback

```bash
# SSH to production server
ssh $ORACLE_USER@$ORACLE_HOST -i ~/.ssh/oracle_key

# Find previous image
docker images velora-backend --format "{{.Tag}} {{.CreatedAt}}" | head -5

# Rollback to specific version
docker stop velora-backend
docker rm velora-backend
docker run -d --name velora-backend \
  --restart unless-stopped \
  --env-file /etc/velora/server.env \
  -e NODE_ENV=production \
  -p 5000:5000 \
  velora-backend:<previous-commit-sha>

# Verify
curl http://localhost:5000/health/live
```

## Tested Rollback Procedure

To explicitly test rollback via manual dispatch:

1. Trigger `Deploy` workflow manually.
2. Set `test_rollback` to `true`.
3. Workflow performs a rollback simulation after successful deploy:
   - Temporarily boots previous image.
   - Verifies health endpoint.
   - Re-deploys latest image.

## Local Deployment Validation

```bash
# Build and run locally
cd velora
docker compose up -d --build

# Verify health
curl http://localhost:5000/health/live
curl http://localhost:5000/health/ready

# Check container startup time
docker inspect velora-backend --format '{{.State.StartedAt}}'

# View docs
# http://localhost:5000/api-docs
```

## Deployment Checklist

Before each deployment:

- [ ] All tests passing (`npm test`)
- [ ] Lint clean (`npm run lint`)
- [ ] Docker image builds (`docker build -t velora-backend:test .`)
- [ ] Health endpoints verified locally
- [ ] Environment variables reviewed
- [ ] Rollback procedure understood

## Deployment Timing

- **Target deployment time**: < 5 minutes (build + deploy + health check)
- **Health check timeout**: 60 seconds (20 retries × 3s)
- **Rollback time**: < 30 seconds (previous image already cached)
