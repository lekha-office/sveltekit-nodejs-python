import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, configDefaults } from 'vitest/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      $lib: path.resolve(__dirname, 'packages/client/src/lib'),
    },
  },
  test: {
    exclude: [...configDefaults.exclude, 'tests-e2e/**', '**/node_modules/**', '**/dist/**', '**/build/**'],
    testTimeout: 30000,
    hookTimeout: 60000,
  },
});
