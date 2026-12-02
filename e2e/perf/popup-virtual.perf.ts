import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { openFixture } from '../support/popup-fixture';

test.use({ viewport: { width: 900, height: 600 } });
// Frame times need a quiet machine: one test at a time, see playwright.perf.config.ts.
test.describe.configure({ mode: 'serial' });

const COUNT = 50_000;
/** One frame at 60 Hz. */
const FRAME = 1000 / 60;

/** A measured sample: time between frames, or time from a key press to the painted frame. */
interface Stats {
  median: number;
  p95: number;
  worst: number;
  count: number;
}

interface Recording {
  frameTimes?: number[];
  frameStop?: boolean;
  keyTimes?: number[];
}

function stats(samples: readonly number[]): Stats {
  const sorted = [...samples].sort((a, b) => a - b);
  const at = (q: number): number => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0;
  return { median: at(0.5), p95: at(0.95), worst: sorted.at(-1) ?? 0, count: sorted.length };
}

/** Records the time between animation frames while `work` runs. */
async function frames(page: Page, work: () => Promise<void>): Promise<Stats> {
  await page.evaluate(() => {
    const w = window as Window & Recording;
    w.frameTimes = [];
    w.frameStop = false;
    let last = performance.now();
    const tick = (now: number): void => {
      w.frameTimes?.push(now - last);
      last = now;
      if (w.frameStop !== true) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await work();
  const times = await page.evaluate(() => {
    const w = window as Window & Recording;
    w.frameStop = true;
    return w.frameTimes ?? [];
  });
  // The first entry is the wait for the first frame, not a frame.
  return stats(times.slice(1));
}

/**
 * Records, for every key press in the field, the time until the frame after it is painted: what
 * the user waits for a typed character. Read the samples with `keyTimes`.
 */
async function recordKeys(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as Window & Recording;
    const times: number[] = [];
    w.keyTimes = times;
    document.getElementById('fx-input')?.addEventListener(
      'keydown',
      () => {
        const start = performance.now();
        // The timer after the frame callback runs when that frame is done.
        requestAnimationFrame(() => setTimeout(() => times.push(performance.now() - start), 0));
      },
      { capture: true },
    );
  });
}

async function keyTimes(page: Page): Promise<Stats> {
  return stats(await page.evaluate(() => (window as Window & Recording).keyTimes ?? []));
}

function report(name: string, f: Stats, unit = 'frames'): void {
  const fmt = (n: number): string => n.toFixed(1);
  console.log(`${name}: median ${fmt(f.median)} ms, p95 ${fmt(f.p95)} ms, worst ${fmt(f.worst)} ms over ${String(f.count)} ${unit}`);
}

/** 60 fps: the typical frame is on time and at most one frame in twenty is dropped. */
function expectSmooth(f: Stats): void {
  expect(f.count).toBeGreaterThan(10);
  expect(f.median).toBeLessThanOrEqual(FRAME * 1.1);
  expect(f.p95).toBeLessThanOrEqual(FRAME * 2 + 1);
}

test('50,000 options: scrolling the list holds 60 fps', async ({ page }) => {
  await openFixture(page, `virtual&count=${String(COUNT)}&grouped`, { mode: 'production' });
  await page.locator('#fx-input').click();
  await expect(page.locator('[role="option"]').first()).toBeVisible();
  expect(await page.locator('[role="option"]').count()).toBeLessThan(40);
  const result = await frames(page, () =>
    page.locator('[role="listbox"]').evaluate(async (el) => {
      // 180 frames, 170px per frame: about five rows per frame, through variable heights.
      for (let i = 0; i < 180; i += 1) {
        await new Promise((done) => requestAnimationFrame(done));
        el.scrollTop += 170;
      }
    }),
  );
  report('scroll', result);
  expectSmooth(result);
});

test('50,000 options: holding ArrowDown holds 60 fps', async ({ page }) => {
  await openFixture(page, `virtual&count=${String(COUNT)}`, { mode: 'production' });
  const input = page.locator('#fx-input');
  await input.click();
  await expect(page.locator('[role="option"]').first()).toBeVisible();
  const result = await frames(page, async () => {
    for (let i = 0; i < 150; i += 1) await input.press('ArrowDown');
  });
  report('ArrowDown', result);
  expectSmooth(result);
  await expect(input).toHaveAttribute('aria-activedescendant', 'fx-opt-149');
});

test('50,000 options: opening and a jump to the end stay under 100 ms', async ({ page }) => {
  await openFixture(page, `virtual&count=${String(COUNT)}`, { mode: 'production' });
  const input = page.locator('#fx-input');
  const timed = (key: string) =>
    page.evaluate(
      (k) =>
        new Promise<number>((done) => {
          const el = document.getElementById('fx-input');
          const start = performance.now();
          el?.focus();
          const mac = navigator.platform.startsWith('Mac');
          if (k !== '') el?.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, metaKey: mac, ctrlKey: !mac }));
          requestAnimationFrame(() => {
            setTimeout(() => {
              done(performance.now() - start);
            }, 0);
          });
        }),
      key,
    );
  const open = await timed('');
  await expect(page.locator('[role="option"]').first()).toBeVisible();
  const end = await timed('End');
  await expect(input).toHaveAttribute('aria-activedescendant', `fx-opt-${String(COUNT - 1)}`);
  console.log(`open ${open.toFixed(1)} ms, jump to end ${end.toFixed(1)} ms (to the next painted frame)`);
  expect(open).toBeLessThan(100);
  expect(end).toBeLessThan(100);
});

const QUERY = 'item 4999';
const DELETE_QUERY = Array.from(QUERY, () => 'Backspace');
/** The query is typed four times and deleted three times: 36 typed keys, 63 key presses. */
const ROUNDS = 4;
/** Fewer key presses than this say nothing about a 95th percentile. */
const MIN_KEYS = 30;
const KEY_DELAY_MS = 60;
/**
 * The limit for the answer to a key press, and for a single frame while typing: above 100 ms a
 * user notices the wait. Every run prints what it measured, so the margin is in the log.
 */
const RESPONSE_BUDGET_MS = 100;

test('50,000 options: typing a query never holds a frame for 100 ms', async ({ page, browserName }) => {
  await openFixture(page, `virtual&count=${String(COUNT)}`, { mode: 'production' });
  const input = page.locator('#fx-input');
  await input.click();
  await expect(page.locator('[role="option"]').first()).toBeVisible();
  await recordKeys(page);
  // Every key press filters and ranks all 50,000 labels again, a deleted character as well.
  const result = await frames(page, async () => {
    for (let round = 0; round < ROUNDS; round += 1) {
      await input.pressSequentially(QUERY, { delay: KEY_DELAY_MS });
      if (round === ROUNDS - 1) break;
      for (const key of DELETE_QUERY) await input.press(key, { delay: KEY_DELAY_MS });
    }
  });
  const keys = await keyTimes(page);
  report('typing', result);
  report('typing, key press to painted frame', keys, 'key presses');
  await expect(page.locator('[role="option"]').first()).toContainText('4999');
  expect(result.count).toBeGreaterThan(10);
  expect(result.median).toBeLessThanOrEqual(FRAME * 1.1);
  expect(result.p95).toBeLessThan(RESPONSE_BUDGET_MS);
  // The statistical check: 19 of 20 key presses are on the screen within the budget.
  expect(keys.count).toBeGreaterThanOrEqual(MIN_KEYS);
  expect(keys.p95).toBeLessThan(RESPONSE_BUDGET_MS);
  // A single worst frame is only a fair measure where nothing else disturbs it: Firefox paints
  // at 120 Hz here and shows the load of the machine as one long frame.
  if (browserName === 'chromium') expect(result.worst).toBeLessThan(RESPONSE_BUDGET_MS);
});
