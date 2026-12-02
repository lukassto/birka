import { withGuidepup } from '@guidepup/playwright';
import { defineConfig, devices } from '@playwright/test';

/** `E2E_PORT` points the suite at an already running copy of the demo. */
const PORT = Number(process.env.E2E_PORT ?? 4173);
const isCi = Boolean(process.env.CI);

/**
 * Real screen readers through Guidepup: VoiceOver (macOS), NVDA (Windows), Orca (Linux).
 * withGuidepup forces serial, headed runs: a screen reader owns the whole desktop.
 * One attempt per test, no retries. Each OS runs the reader it has.
 */
const byPlatform = {
  darwin: {
    testMatch: '**/voiceover.sr.ts',
    projects: [
      { name: 'voiceover-webkit', use: { ...devices['Desktop Safari'] } },
      { name: 'voiceover-chromium', use: { ...devices['Desktop Chrome'] } },
    ],
  },
  win32: {
    testMatch: '**/nvda.sr.ts',
    projects: [
      { name: 'nvda-chromium', use: { ...devices['Desktop Chrome'] } },
      { name: 'nvda-firefox', use: { ...devices['Desktop Firefox'] } },
    ],
  },
  linux: {
    testMatch: '**/orca.sr.ts',
    projects: [{ name: 'orca-firefox', use: { ...devices['Desktop Firefox'] } }],
  },
} as const;

const platform: keyof typeof byPlatform =
  process.platform === 'darwin' || process.platform === 'win32' ? process.platform : 'linux';
const plan = byPlatform[platform];

export default defineConfig(
  withGuidepup({
    testDir: './e2e/assistive',
    testMatch: plan.testMatch,
    retries: 0,
    timeout: 5 * 60 * 1000,
    reportSlowTests: null,
    reporter: isCi ? [['github'], ['list']] : 'list',
    use: { baseURL: `http://localhost:${PORT}/birka/`, trace: isCi ? 'retain-on-failure' : 'off' },
    projects: [...plan.projects],
    webServer: {
      command: 'pnpm --filter birka-demo preview',
      url: `http://localhost:${PORT}/birka/`,
      reuseExistingServer: !isCi,
      timeout: 60_000,
    },
  }),
);
