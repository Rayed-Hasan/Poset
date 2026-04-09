// =============================================================================
// Vitest Configuration — Velora Server
// =============================================================================

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/setup.js'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json'],
      reportsDirectory: './coverage',
      exclude: [
        'node_modules/**',
        'tests/**',
        'migrations/**',
        'coverage/**',
        '*.config.js',
      ],
      thresholds: {
        global: {
          statements: 80,
          branches: 80,
          functions: 80,
          lines: 80,
        },
      },
    },
    include: [
      'tests/**/*.test.js',
      'tests/**/*.integration.test.js',
      'tests/**/*.e2e.test.js',
    ],
    exclude: ['node_modules/**', 'dist/**'],
    testTimeout: 10000,
    hookTimeout: 10000,
    reporters: ['verbose'],
  },
});
