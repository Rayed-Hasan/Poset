// =============================================================================
// Vitest Configuration — Critical Path Coverage Gate
// =============================================================================

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/setup.js'],
    include: [
      'tests/unit/services/automation.evaluationService.test.js',
      'tests/unit/services/automation.triggerService.test.js',
    ],
    exclude: ['node_modules/**', 'dist/**'],
    testTimeout: 10000,
    hookTimeout: 10000,
    reporters: ['verbose'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json'],
      reportsDirectory: './coverage-critical',
      include: [
        'services/automation/evaluationService.js',
        'services/automation/triggerService.js',
      ],
      exclude: [
        'node_modules/**',
        'tests/**',
        'migrations/**',
        'coverage/**',
        '*.config.js',
      ],
      thresholds: {
        statements: 90,
        branches: 90,
        functions: 90,
        lines: 90,
      },
    },
  },
});
