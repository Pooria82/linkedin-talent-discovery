import { defineConfig } from '@playwright/test';
import base from './playwright.config';

export default defineConfig(base, {
  testMatch: '**/imports.dev.ts',
  outputDir: 'test-results/imports',
});
