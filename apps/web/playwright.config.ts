import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false, // one shared in-memory database per run
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    // Lets sandboxes with a preinstalled Chromium reuse it. Unset = Playwright's own browser.
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH }
      : {},
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'] } }, // mobile-first: the phone layout is tested first
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: `pnpm start --port ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: !process.env.CI,
    // A demo deployment in miniature: production build, mock personas allowed, throwaway database.
    env: {
      PGLITE_DATA_DIR: 'memory',
      DATABASE_DRIVER: 'pglite',
      DEMO_MODE: 'true',
      AUTH_SECRET: 'e2e-only-secret-not-for-real-use-000000',
    },
    timeout: 60_000,
  },
});
