import { defineConfig, devices } from '@playwright/test';

/** `E2E_PORT` points the suite at an already running copy of the demo. */
const PORT = Number(process.env.E2E_PORT ?? 4173);
const isCi = Boolean(process.env.CI);

type Engine = 'chromium' | 'firefox' | 'webkit';
const ENGINES: Engine[] = ['chromium', 'firefox', 'webkit'];
const DEVICES = ['iPhone 15', 'Pixel 7', 'iPad Pro 11', 'Galaxy Tab S9'] as const;

/**
 * Touch devices in all three engines. The descriptor gives viewport, pixel ratio, user agent and
 * touch; `defaultBrowserType` moves it to each engine. Firefox has no `isMobile` emulation, so it
 * keeps `hasTouch` and the device viewport only. One attempt per test, no retries.
 */
const projects = DEVICES.flatMap((device) =>
  ENGINES.map((engine) => {
    const descriptor = { ...devices[device] };
    const use = engine === 'firefox' ? { ...descriptor, isMobile: false } : descriptor;
    return {
      name: `${device.toLowerCase().replaceAll(' ', '-')}-${engine}`,
      use: { ...use, defaultBrowserType: engine },
    };
  }),
);

export default defineConfig({
  testDir: './e2e/touch',
  testMatch: '**/*.touch.ts',
  fullyParallel: true,
  forbidOnly: isCi,
  retries: 0,
  reporter: isCi ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/birka/`,
    trace: isCi ? 'retain-on-failure' : 'off',
    // The popup fades in: specs measure right after opening, so motion is off here.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects,
  webServer: {
    command: 'pnpm --filter birka-demo preview',
    url: `http://localhost:${PORT}/birka/`,
    reuseExistingServer: !isCi,
    timeout: 60_000,
  },
});
