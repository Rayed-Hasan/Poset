import js from '@eslint/js';
import globals from 'globals';

export default [
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.node,
        fetch: 'readonly',
        URL: 'readonly',
        URLSearchParams: 'readonly',
        AbortController: 'readonly',
        FormData: 'readonly',
        Headers: 'readonly',
        Request: 'readonly',
        Response: 'readonly',
      }
    },
    rules: {
      'no-unused-vars': ['warn', { 
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
        caughtErrors: 'none'
      }],
      'no-console': ['error', { allow: ['warn', 'error', 'info'] }],
      'no-var': 'error',
      'prefer-const': 'warn',
    }
  },
  {
    files: ['tests/load/**/*.js'],
    languageOptions: {
      globals: {
        __ENV: 'readonly',
        __VU: 'readonly',
        http: 'readonly',
        check: 'readonly',
        sleep: 'readonly',
        group: 'readonly',
      }
    }
  },
  {
    files: ['tests/**/*.js', 'get-api-key.js'],
    rules: {
      'no-console': 'off',
    }
  },
  {
    ignores: [
      'node_modules/**',
      'dist/**',
      'coverage/**',
      'public/widget/**',
      '.env*'
    ]
  }
];
