import { defineConfig, devices } from '@playwright/test';

const isCi = Boolean(process.env.CI);

/**
 * Frame time specs. They measure wall clock time, so their result depends on what else the machine
 * does: one worker, one test at a time, and not part of `pnpm e2e` or of the pull request gate.
 * The `perf` workflow runs them on main and every night. One attempt per test, no retries.
 * The specs serve their fixture from memory and need neither the built site nor a web server.
 */
export default defineConfig({
  testDir: './e2e/perf',
  testMatch: '**/*.perf.ts',
  fullyParallel: false,
  workers: 1,
  forbidOnly: isCi,
  retries: 0,
  reporter: isCi ? [['github'], ['list']] : 'list',
  use: {
    trace: isCi ? 'retain-on-failure' : 'off',
    // The popup fades in: specs measure right after opening, so motion is off here.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
