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

## Rollback Strategy

Rollback is automatic when deployment health check fails:

1. Capture currently running image from existing container.
2. Deploy new container image.
3. Probe `/health/live` repeatedly.
4. If probes fail:
   - Stop failed container.
   - Restart container from previously running image.
   - Mark workflow failed.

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

# View docs
# http://localhost:5000/api-docs
```

## Zero-Downtime Notes

Current strategy is fast restart with automated fallback. For strict zero-downtime,
use blue-green with a reverse proxy and traffic cutover. This repository now includes
rollback automation as the reliability baseline.
