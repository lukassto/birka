import { defineConfig } from 'vitest/config';

// A high run count (FC_NUM_RUNS, used by the preflight and the nightly job) needs more time per test.
const TEST_TIMEOUT_MS = 20_000;
const HIGH_RUN_TEST_TIMEOUT_MS = 600_000;
const highRuns = Boolean(process.env.FC_NUM_RUNS);

export default defineConfig({
  test: {
    environment: 'jsdom',
    globalSetup: ['tests/global-setup.ts'],
    setupFiles: ['tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    testTimeout: highRuns ? HIGH_RUN_TEST_TIMEOUT_MS : TEST_TIMEOUT_MS,
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.d.ts',
        'src/**/index.ts',
        'src/core.ts',
        'src/headless.ts',
        'src/index.ts',
      ],
      reporter: ['text-summary', 'text'],
      thresholds: { lines: 90, functions: 90, statements: 90, branches: 85 },
    },
  },
});
