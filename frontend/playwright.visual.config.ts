import { defineConfig } from '@playwright/test';
import base from './playwright.config';

export default defineConfig(base, {
  testMatch: '**/visual.ts',
  outputDir: 'test-results/visual',
  updateSnapshots: 'none',
});
