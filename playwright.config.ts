import { defineConfig, devices } from '@playwright/test';

/** `E2E_PORT` points the suite at an already running copy of the demo. */
const PORT = Number(process.env.E2E_PORT ?? 4173);
const isCi = Boolean(process.env.CI);

/** One attempt per test, no retries. Runs against the built and prerendered demo. */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: isCi,
  retries: 0,
  reporter: isCi ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/birka/`,
    trace: isCi ? 'retain-on-failure' : 'off',
    // The popup fades in: specs measure and run axe right after opening, so motion is off here.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // The real-IME specs need the Chromium DevTools protocol.
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testIgnore: '**/*-cdp.spec.ts' },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, testIgnore: '**/*-cdp.spec.ts' },
  ],
  webServer: {
    command: 'pnpm --filter birka-demo preview',
    url: `http://localhost:${PORT}/birka/`,
    reuseExistingServer: !isCi,
    timeout: 60_000,
  },
});
