// =============================================================================
// Vitest Configuration — E2E Tests with Testcontainers
// =============================================================================

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/e2e/setup.testcontainers.js'],
    include: ['tests/e2e/**/*.test.js'],
    exclude: ['node_modules/**', 'dist/**', 'tests/unit/**', 'tests/integration/**'],
    testTimeout: 120000,
    hookTimeout: 120000,
    reporters: ['verbose'],
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
  },
});