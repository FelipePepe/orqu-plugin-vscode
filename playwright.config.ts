import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test/e2e-playwright',
  timeout: 120_000,
  retries: 0,
  reporter: [['list']]
});
