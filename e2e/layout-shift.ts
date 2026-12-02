import { expect, type Page } from '@playwright/test';

// Layout shift measurement for the site specs. The Layout Instability API exists in Chromium only.

interface ShiftRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface ShiftEntry extends PerformanceEntry {
  value: number;
  hadRecentInput: boolean;
  sources: { node: Node | null; previousRect: ShiftRect; currentRect: ShiftRect }[];
}

interface ShiftState {
  value: number;
  /** One line per shift: when, how much, which elements moved from where to where. */
  report: string[];
}

type ShiftWindow = Window & { __cls: ShiftState };

/**
 * Starts recording layout shifts before the page loads. Call before `goto`, check with `expectNoLayoutShift`.
 * The Layout Instability API exists in Chromium only.
 */
export async function watchLayoutShift(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const state: ShiftState = { value: 0, report: [] };
    (window as unknown as ShiftWindow).__cls = state;
    const rect = (r: ShiftRect) => [r.x, r.y, r.width, r.height].map((n) => Math.round(n * 10) / 10).join(' ');
    const name = (node: Node | null) => {
      const el = node instanceof Element ? node : (node?.parentElement ?? null);
      if (!el) return 'removed node';
      const id = el.id ? `#${el.id}` : '';
      const classes = [...el.classList].map((c) => `.${c}`).join('');
      return `${node instanceof Element ? '' : 'text in '}${el.localName}${id}${classes}`;
    };
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as ShiftEntry[]) {
        if (entry.hadRecentInput) continue;
        state.value += entry.value;
        const moved = entry.sources.map((s) => `${name(s.node)} [${rect(s.previousRect)}] to [${rect(s.currentRect)}]`);
        const loaded = [...document.fonts].filter((face) => face.status === 'loaded').length;
        state.report.push(
          `${entry.value} at ${Math.round(entry.startTime)} ms, document ${document.readyState}, ${loaded} font faces loaded: ${moved.join('; ')}`,
        );
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
}

/**
 * Asserts that nothing moved since the page started to load. A failure lists every shift with the
 * elements that moved (x y width height, before and after), so a red run names its cause.
 */
export async function expectNoLayoutShift(page: Page): Promise<void> {
  // Two frames, so shifts from the last paint are delivered to the observer.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const state = await page.evaluate(() => (window as unknown as ShiftWindow).__cls);
  expect(state.value, `layout shifts:\n${state.report.join('\n')}`).toBe(0);
}

/** Characters of markup between two paints in `loadPiecewise`. */
const MARKUP_PIECE = 512;

/**
 * Cuts markup into pieces of at most `size` characters. Every stylesheet link ends a piece: a
 * stylesheet blocks rendering, so on a real load nothing after it is painted before it is there.
 */
function markupPieces(html: string, size: number): string[] {
  const stops = [...html.matchAll(/<link rel="stylesheet"[^>]*>/g)].map((match) => match.index + match[0].length);
  const pieces: string[] = [];
  let from = 0;
  for (const stop of [...stops, html.length]) {
    while (from < stop) {
      const to = Math.min(from + size, stop);
      pieces.push(html.slice(from, to));
      from = to;
    }
  }
  return pieces;
}

/**
 * Loads `markup` at `path` in small pieces with a paint after each one. A browser may paint
 * whenever its parser pauses (on a busy machine it does so at the inline scripts in front of an
 * island), so anything that is placed by content further down the page shows up as a layout shift.
 */
export async function loadPiecewise(page: Page, path: string, markup: string): Promise<void> {
  await page.route(
    (url) => url.searchParams.has('shell'),
    (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>shell</title>' }),
  );
  await page.goto(`${path}?shell`);
  await page.evaluate(async (pieces) => {
    const painted = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const styled = () => [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].every((link) => link.sheet);
    document.open();
    for (const piece of pieces) {
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- the one way to feed the parser a document in pieces
      document.write(piece);
      while (!styled()) await new Promise((resolve) => setTimeout(resolve, 5));
      await painted();
    }
    document.close();
  }, markupPieces(markup, MARKUP_PIECE));
}
