import { defineConfig, devices } from '@playwright/test';

const ci = Boolean(process.env.CI);

export default defineConfig({
  testDir: 'tests',
  outputDir: 'results',
  globalSetup: './stack.ts',
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  // Each sign-up or login derives keys with Argon2: heavy on the processor, on purpose.
  workers: 2,
  // Generous: Firefox takes far longer to derive keys, more so on a busy computer.
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: ci ? [['github'], ['list'], ['html', { open: 'never', outputFolder: 'report' }]] : 'list',
  use: {
    baseURL: 'http://localhost:18080',
    locale: 'en-US',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
  ],
});
