import { defineConfig } from '@playwright/test';
const imports = process.argv.includes('imports.dev.ts');

export default defineConfig({
  testDir: 'e2e',
  outputDir: imports ? 'test-results/imports' : 'test-results/demo',
  testMatch: imports ? '**/imports.dev.ts' : '**/*.spec.ts',
  workers: 1,
  timeout: 30000,
  use: {
    baseURL: 'http://127.0.0.1:14301',
    viewport: { width: 1360, height: 850 },
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  reporter: 'list',
});
