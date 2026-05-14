# =============================================================================
# Velora — Makefile
# Production deployment targets and common operations
# =============================================================================

.PHONY: help dev build test lint load-test docker-build docker-up docker-down \
        deploy deploy-staging rollback health-check logs clean

# Default target
help: ## Show this help
	@echo ""
	@echo "Velora Makefile — Available Targets"
	@echo "==================================="
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2}'
	@echo ""

# ---------------------------------------------------------------------------
# Development
# ---------------------------------------------------------------------------

dev: ## Start backend in development mode
	cd server && npm run dev

dev-client: ## Start frontend in development mode
	cd client && npm run dev

install: ## Install all dependencies (server + client)
	cd server && npm ci
	cd client && npm ci

# ---------------------------------------------------------------------------
# Quality
# ---------------------------------------------------------------------------

test: ## Run all server tests
	cd server && npm test

test-coverage: ## Run tests with coverage report
	cd server && npm run test:coverage:full

lint: ## Run ESLint on server code
	cd server && npm run lint

lint-fix: ## Auto-fix ESLint issues
	cd server && npm run lint:fix

audit: ## Run npm audit for vulnerabilities
	cd server && npm audit --omit=dev

# ---------------------------------------------------------------------------
# Load Testing (requires k6 CLI — https://k6.io/docs/get-started/installation/)
# ---------------------------------------------------------------------------

load-test: ## Run k6 load test (smoke profile — 100 VUs)
	cd server && npm run load:smoke

load-test-dashboard: ## Run k6 load test against dashboard stats endpoint
	cd server && k6 run tests/load/k6_dashboard_stats.k6.js

load-test-webhooks: ## Run k6 load test against WhatsApp webhooks
	cd server && k6 run tests/load/k6_webhooks_whatsapp.k6.js

load-test-widget: ## Run k6 load test against widget chat endpoint
	cd server && k6 run tests/load/k6_widget_chat.k6.js

# ---------------------------------------------------------------------------
# Docker
# ---------------------------------------------------------------------------

docker-build: ## Build Docker image for production
	docker build -t velora-backend:latest .

docker-up: ## Start all services via docker-compose
	docker compose up -d --build

docker-down: ## Stop all services
	docker compose down

docker-logs: ## Tail backend container logs
	docker logs velora-backend --follow --tail=100

docker-shell: ## Open shell in running backend container
	docker exec -it velora-backend sh

docker-size: ## Show Docker image size
	@docker images velora-backend:latest --format "Image: {{.Repository}}:{{.Tag}}  Size: {{.Size}}"

# ---------------------------------------------------------------------------
# Health Checks
# ---------------------------------------------------------------------------

health-check: ## Run health checks against local deployment
	@echo "=== Liveness ==="
	@curl -sf http://localhost:5000/health/live | python -m json.tool 2>/dev/null || echo "FAILED"
	@echo "\n=== Readiness ==="
	@curl -sf http://localhost:5000/health/ready | python -m json.tool 2>/dev/null || echo "FAILED"
	@echo "\n=== Metrics ==="
	@curl -sf http://localhost:5000/health/metrics | python -m json.tool 2>/dev/null || echo "FAILED"

# ---------------------------------------------------------------------------
# Deployment
# ---------------------------------------------------------------------------

deploy: ## Deploy to production (triggers GitHub Actions workflow)
	@echo "Deploying to production via GitHub Actions..."
	gh workflow run deploy.yml --ref main
	@echo "Monitor progress: gh run list --workflow=deploy.yml"

deploy-staging: ## Deploy to staging (manual push)
	@echo "Deploying to staging..."
	git push origin main

rollback: ## Test rollback procedure via GitHub Actions
	@echo "Running rollback simulation..."
	gh workflow run deploy.yml --ref main -f test_rollback=true

# ---------------------------------------------------------------------------
# Blue-Green Deployment (Docker)
# ---------------------------------------------------------------------------

deploy-blue-green: ## Perform blue-green deployment locally
	@echo "=== Blue-Green Deployment ==="
	@IMAGE_TAG=$$(git rev-parse --short HEAD) && \
	echo "Building new image: velora-backend:$$IMAGE_TAG" && \
	docker build -t velora-backend:$$IMAGE_TAG . && \
	echo "Starting green (new) container..." && \
	docker run -d --name velora-backend-green \
		--env-file ./server/.env \
		-e NODE_ENV=production \
		-p 5001:5000 \
		velora-backend:$$IMAGE_TAG && \
	echo "Waiting for green container health..." && \
	sleep 10 && \
	curl -sf http://localhost:5001/health/live > /dev/null && \
	echo "Green container healthy! Switching traffic..." && \
	docker stop velora-backend 2>/dev/null || true && \
	docker rm velora-backend 2>/dev/null || true && \
	docker rename velora-backend-green velora-backend && \
	echo "Remapping ports..." && \
	docker stop velora-backend && \
	docker run -d --name velora-backend \
		--env-file ./server/.env \
		-e NODE_ENV=production \
		-p 5000:5000 \
		--restart unless-stopped \
		velora-backend:$$IMAGE_TAG && \
	echo "Blue-green deployment complete!"

# ---------------------------------------------------------------------------
# Cleanup
# ---------------------------------------------------------------------------

clean: ## Remove build artifacts and coverage reports
	rm -rf server/coverage server/coverage-critical server/dist client/dist
	docker image prune -f 2>/dev/null || true
