import js from '@eslint/js';
import next from 'eslint-config-next/core-web-vitals';
import { defineConfig, globalIgnores } from 'eslint/config';
import ts from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['**/dist', '**/.next', '**/next-env.d.ts', 'playwright-report', 'test-results']),
  js.configs.recommended,
  ts.configs.recommended,
  // Règles de React, de Next.js et d'accessibilité (jsx-a11y), pour le site seulement.
  { files: ['apps/web/**/*.{ts,tsx}'], extends: [next], settings: { next: { rootDir: 'apps/web' } } },
  // Une promesse oubliée cacherait une erreur : elle doit être attendue ou marquée « void ».
  {
    files: ['apps/**/*.{ts,tsx}'],
    languageOptions: { parserOptions: { projectService: true } },
    rules: { '@typescript-eslint/no-floating-promises': 'error' },
  },
]);
