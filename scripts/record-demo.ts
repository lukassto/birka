// Records the README animation from the hero card of the built site (demo/dist), light and dark.
// Every frame is a screenshot at a scripted point in time: timers run on Playwright's clock, CSS
// transitions are paused and moved by hand, the caret blinks on the same schedule. The script
// fails when anything outside the field and the reserved list space changes between frames.
//
//   node scripts/record-demo.ts                    full quality, 2x, writes assets/demo-{light,dark}.{webp,png}
//   node scripts/record-demo.ts --preview          half size, lossy, for a first look
//   options: --out <dir>  --url <site url>  --keep <frames dir>
//
// Sections: settings and story, site server, stage, checks, recording.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Locator, type Page } from '@playwright/test';

// ---------------------------------------------------------------- settings and story
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (name: string): boolean => args.includes(`--${name}`);
const option = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

const PREVIEW = flag('preview');
const OUT_DIR = resolve(option('out') ?? join(root, 'assets'));
const THEMES = ['light', 'dark'] as const;
type Theme = (typeof THEMES)[number];

const FPS = 30;
const DURATION_MS = 7800;
const SCALE = PREVIEW ? 1 : 2;
const SIZE_BUDGET_KB = 500;
const PASTE_TEXT = 'TypeScript, Vite, Vitest';
/** The caret is on for this long after a key press, then off for as long, like a native caret. */
const CARET_HALF_PERIOD_MS = 530;
const CLOCK_START = new Date('2026-01-01T00:00:00Z');
const CLOCK_PAUSE = new Date('2026-01-01T00:01:00Z');

interface Step {
  at: number;
  run: (input: Locator) => Promise<void>;
  /** The published loop starts in the hold after this step, and that picture is the static fallback image. */
  poster?: true;
}

async function paste(input: Locator, text: string): Promise<void> {
  await input.evaluate((el, value) => {
    const data = new DataTransfer();
    data.setData('text/plain', value);
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: data });
    el.dispatchEvent(event);
  }, text);
}

/** One loop, recorded from an empty field back to an empty field. The file starts at the `poster` step. */
const STORY: readonly Step[] = [
  // One frame apart: the list for "r" alone has one option more than the reserved space holds,
  // and in its first frame a list is still at opacity 0, so only the list for "re" is ever seen.
  { at: 800, run: (input) => input.press('r') },
  { at: 833, run: (input) => input.press('e') },
  { at: 1700, run: (input) => input.press('ArrowDown') },
  { at: 2050, run: (input) => input.press('ArrowDown'), poster: true },
  { at: 2750, run: (input) => input.press('Enter') },
  { at: 3600, run: (input) => paste(input, PASTE_TEXT) },
  { at: 4750, run: (input) => input.press('Backspace') },
  { at: 5350, run: (input) => input.press('Backspace') },
  { at: 6100, run: (input) => input.press('ControlOrMeta+a') },
  { at: 6700, run: (input) => input.press('Backspace') },
];

// ---------------------------------------------------------------- site server
// A static file server for the built site, so the recording needs no running preview.
const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

interface Site {
  url: string;
  close: () => void;
}

/** Serves `dir` below `base` on a free local port. */
async function serveSite(dir: string, base: string): Promise<Site> {
  if (!existsSync(join(dir, 'index.html'))) {
    throw new Error(`${dir} has no index.html. Build the site first: pnpm demo:build`);
  }
  const server = createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    const inside = pathname.startsWith(base) ? pathname.slice(base.length) : pathname;
    const file = normalize(join(dir, inside.endsWith('/') ? `${inside}index.html` : inside));
    if (!file.startsWith(dir + sep)) {
      response.writeHead(403).end();
      return;
    }
    readFile(file).then(
      (body) => response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body),
      () => response.writeHead(404).end(),
    );
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}${base}/`,
    close: () => {
      server.close();
    },
  };
}

// ---------------------------------------------------------------- stage
// The hero card of the landing page, alone on a transparent page, pinned to a fixed box.
/** CSS pixels. The image is `width` wide, the card sits inside with room for its shadow. */
const STAGE = {
  viewport: { width: 1280, height: 800 },
  width: 720,
  cardLeft: 40,
  cardTop: 28,
  cardWidth: 640,
  marginBottom: 52,
} as const;

const SELECTORS = {
  stage: '[data-testid="hero-stage"]',
  slot: '[data-testid="hero-popup-slot"]',
  input: '#hero-input-input',
  hydrated: 'astro-island:not([ssr]) #hero-input-input',
  chip: '#hero-input [data-tag]',
  popup: '#hero-input [data-ti-popup]',
} as const;

const STAGE_CSS = `
  html, body { background: transparent !important; overflow: hidden !important; }
  .hero-glow { display: none !important; }
  ${SELECTORS.stage} {
    position: fixed !important;
    left: ${STAGE.cardLeft}px; top: ${STAGE.cardTop}px; width: ${STAGE.cardWidth}px; margin: 0 !important;
  }
  /* Its own layer for the whole recording. Without it Chromium moves the row to a new layer while
     a tag fades in, and its text is drawn one colour step differently for those frames. */
  .hero-hints { will-change: transform; }
  /* The caret is drawn by the browser. Its blinking is switched off here and scripted per frame. */
  [data-ti-input] { caret-animation: manual; }
  .rec-caret-off [data-ti-input] { caret-color: transparent !important; }
`;

/** A box as x, y, width, height in CSS pixels, rounded to 0.01. */
type Box = readonly [number, number, number, number];

interface FrameBoxes {
  stage: Box;
  field: Box;
  slot: Box;
  /** Undefined while the list is closed. */
  popup: Box | undefined;
  /** Rows of tags in the field. The field box must be the same for the same number. */
  rows: number;
  /** How far the field and the list paint outside their boxes (focus ring, shadow). */
  fieldPaint: number;
  popupPaint: number;
}

/** Leaves only the hero card visible, empties the field and puts the caret into it. */
async function prepareStage(page: Page): Promise<Locator> {
  await page.waitForSelector(SELECTORS.hydrated);
  await page.addStyleTag({ content: STAGE_CSS });
  await page.evaluate((selector) => {
    // The same key symbols on every machine that records.
    document.documentElement.dataset.platform = 'mac';
    let node = document.querySelector<HTMLElement>(selector);
    while (node && node !== document.body) {
      for (const sibling of node.parentElement?.children ?? []) {
        if (sibling !== node && sibling instanceof HTMLElement) sibling.style.display = 'none';
      }
      node = node.parentElement;
    }
  }, SELECTORS.stage);
  await page.evaluate(() => document.fonts.ready);

  const input = page.locator(SELECTORS.input);
  await input.focus();
  const chips = page.locator(SELECTORS.chip);
  for (let guard = 0; guard < 8 && (await chips.count()) > 0; guard += 1) await input.press('Backspace');
  await input.press('Escape');
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) animation.finish();
  });
  if ((await chips.count()) !== 0 || (await page.locator(SELECTORS.popup).isVisible())) {
    throw new Error('the stage did not reach its first frame: an empty field with a closed list');
  }
  return input;
}

interface FrameInput {
  now: number;
  caretOn: boolean;
}

/**
 * Runs in the page once per frame. Transitions are paused when they appear and then set to the
 * frame time, so a frame shows exactly what the component shows that many milliseconds in.
 */
function measureFrame({ now, caretOn }: FrameInput): FrameBoxes {
  const store = globalThis as unknown as { recAnimations?: Map<Animation, number> };
  const started = (store.recAnimations ??= new Map<Animation, number>());
  // Setting the time of a transition can start another one, for example on a child that inherits
  // the colour its parent is fading. So: collect, set the times, and repeat until nothing new shows up.
  let settled = false;
  for (let pass = 0; pass < 5; pass += 1) {
    let fresh = 0;
    for (const animation of document.getAnimations()) {
      if (started.has(animation)) continue;
      animation.pause();
      started.set(animation, now);
      fresh += 1;
    }
    settled = pass > 0 && fresh === 0;
    if (settled) break;
    for (const [animation, startedAt] of started) {
      const end = Number(animation.effect?.getComputedTiming().endTime ?? 0);
      if (animation.playState === 'idle') started.delete(animation);
      else if (now - startedAt >= end) {
        animation.finish();
        started.delete(animation);
      } else animation.currentTime = now - startedAt;
    }
  }
  if (!settled) throw new Error(`transitions keep starting at ${now} ms: the frame would not be repeatable`);
  document.documentElement.classList.toggle('rec-caret-off', !caretOn);

  const box = (el: Element): Box => {
    const r = el.getBoundingClientRect();
    const round = (n: number): number => Math.round(n * 100) / 100;
    return [round(r.x), round(r.y), round(r.width), round(r.height)];
  };
  const paint = (el: Element): number => {
    const shadows = getComputedStyle(el).boxShadow.split(/,(?![^(]*\))/);
    const extents = shadows.map((shadow) => {
      const [x = 0, y = 0, blur = 0, spread = 0] = [...shadow.matchAll(/(-?[\d.]+)px/g)].map((m) => Number(m[1]));
      // A blur of radius b is a Gaussian with sigma b / 2 that is drawn out to three sigma.
      return Math.max(Math.abs(x), Math.abs(y)) + spread + blur * 1.5;
    });
    return Math.ceil(Math.max(0, ...extents)) + 1;
  };
  const must = (selector: string): Element => {
    const el = document.querySelector(selector);
    if (!el) throw new Error(`missing ${selector}`);
    return el;
  };
  const field = must('#hero-input [data-ti-field]');
  const popup = document.querySelector<HTMLElement>('#hero-input [data-ti-popup]');
  // A list at opacity 0 paints nothing: it counts as closed.
  const popupStyle = popup ? getComputedStyle(popup) : undefined;
  const open = popup !== null && popupStyle?.display !== 'none' && Number(popupStyle?.opacity) > 0;
  const tops = new Set([...document.querySelectorAll<HTMLElement>('#hero-input [data-tag]')].map((chip) => chip.offsetTop));
  return {
    stage: box(must('[data-testid="hero-stage"]')),
    field: box(field),
    slot: box(must('[data-testid="hero-popup-slot"]')),
    popup: open ? box(popup) : undefined,
    rows: Math.max(1, tops.size),
    fieldPaint: paint(field),
    popupPaint: open ? paint(popup) : 0,
  };
}

// ---------------------------------------------------------------- checks
// Geometry checks on the boxes read in every frame. A violation fails the recording.
/** Boxes are rounded to 0.01, so a sum of two values can be off by that much. */
const ROUNDING = 0.02;
const same = (a: Box, b: Box): boolean => a.every((value, i) => value === b[i]);
const show = (box: Box): string => `[${box.join(', ')}]`;

/**
 * No layout shift, ever: the stage and the reserved list space have one box for the whole
 * recording, the field has one box per number of tag rows, and an open list stays inside its space.
 */
function verifyGeometry(frames: readonly FrameBoxes[]): string {
  const first = frames[0];
  if (!first) throw new Error('no frames recorded');
  if (first.stage[0] !== STAGE.cardLeft || first.stage[1] !== STAGE.cardTop || first.stage[2] !== STAGE.cardWidth) {
    throw new Error(`the stage is not where it was pinned: ${show(first.stage)}`);
  }
  const fieldByRows = new Map<number, Box>();
  let openFrames = 0;
  frames.forEach((frame, index) => {
    if (!same(frame.stage, first.stage)) throw new Error(`frame ${index}: the stage moved, ${show(first.stage)} to ${show(frame.stage)}`);
    if (!same(frame.slot, first.slot)) throw new Error(`frame ${index}: the list space moved, ${show(first.slot)} to ${show(frame.slot)}`);
    const expected = fieldByRows.get(frame.rows) ?? frame.field;
    fieldByRows.set(frame.rows, expected);
    if (!same(frame.field, expected)) {
      throw new Error(`frame ${index}: the field changed with ${frame.rows} row(s), ${show(expected)} to ${show(frame.field)}`);
    }
    if (frame.popup) {
      openFrames += 1;
      const [, y, , height] = frame.popup;
      const [, slotY, , slotHeight] = frame.slot;
      if (y < slotY - ROUNDING || y + height > slotY + slotHeight + ROUNDING) {
        throw new Error(`frame ${index}: the list ${show(frame.popup)} leaves its reserved space ${show(frame.slot)}`);
      }
    }
  });
  if (openFrames === 0) throw new Error('the list never opened');
  const fields = [...fieldByRows].map(([rows, box]) => `${rows} row: ${show(box)}`).join(', ');
  return `stage ${show(first.stage)}, list space ${show(first.slot)}, field ${fields}, list open in ${openFrames} frames`;
}

/**
 * The only region where pixels may change: the field with its focus ring and the list space with
 * the list shadow. In device pixels of the screenshot, as left, top, right, bottom.
 */
function unionBox(frames: readonly FrameBoxes[], scale: number, clip: { width: number; height: number }): number[] {
  const first = frames[0];
  if (!first) throw new Error('no frames recorded');
  const fieldPaint = Math.max(...frames.map((frame) => frame.fieldPaint));
  const popupPaint = Math.max(...frames.map((frame) => frame.popupPaint));
  const fields = frames.map((frame) => frame.field);
  const grow = ([x, y, width, height]: Box, by: number): number[] => [x - by, y - by, x + width + by, y + height + by];
  const parts = [...fields.map((box) => grow(box, fieldPaint)), grow(first.slot, popupPaint)];
  const edge = (pick: (...values: number[]) => number, i: number): number => pick(...parts.map((part) => part[i] ?? 0));
  return [
    Math.max(0, Math.floor(edge(Math.min, 0) * scale)),
    Math.max(0, Math.floor(edge(Math.min, 1) * scale)),
    Math.min(clip.width * scale, Math.ceil(edge(Math.max, 2) * scale)),
    Math.min(clip.height * scale, Math.ceil(edge(Math.max, 3) * scale)),
  ];
}

// ---------------------------------------------------------------- recording
const frameCount = Math.round((DURATION_MS * FPS) / 1000);
const frameTime = (index: number): number => Math.round((index * 1000) / FPS);
const frameOf = (ms: number): number => Math.round((ms * FPS) / 1000);

interface Take {
  manifest: string;
  boxes: FrameBoxes[];
}

async function record(browser: Browser, baseUrl: string, theme: Theme, dir: string): Promise<Take> {
  const context = await browser.newContext({
    viewport: STAGE.viewport,
    deviceScaleFactor: SCALE,
    colorScheme: theme,
    reducedMotion: 'no-preference',
  });
  const page: Page = await context.newPage();
  await page.clock.install({ time: CLOCK_START });
  await page.goto(baseUrl);
  const input = await prepareStage(page);
  await page.clock.pauseAt(CLOCK_PAUSE);

  const boxes: FrameBoxes[] = [];
  const frames: { file: string; at: number }[] = [];
  let poster = 0;
  let lastKeyAt = 0;
  let clip = { x: 0, y: 0, width: STAGE.width, height: 0 };
  for (let index = 0; index < frameCount; index += 1) {
    const now = frameTime(index);
    if (index > 0) await page.clock.runFor(now - frameTime(index - 1));
    for (const step of STORY.filter((s) => frameOf(s.at) === index)) {
      await step.run(input);
      lastKeyAt = now;
      if (step.poster) poster = index;
    }
    const caretOn = Math.floor((now - lastKeyAt) / CARET_HALF_PERIOD_MS) % 2 === 0;
    const measured = await page.evaluate(measureFrame, { now, caretOn });
    boxes.push(measured);
    if (index === 0) clip = { ...clip, height: Math.ceil(measured.stage[1] + measured.stage[3] + STAGE.marginBottom) };
    const file = `${theme}-${String(index).padStart(3, '0')}.png`;
    await page.screenshot({ path: join(dir, file), clip, omitBackground: true, caret: 'initial', animations: 'allow' });
    frames.push({ file, at: now });
  }
  await context.close();

  const geometry = verifyGeometry(boxes);
  console.log(`${theme}: ${frameCount} frames, geometry ok (${geometry})`);
  const manifest = join(dir, `${theme}.json`);
  const union = unionBox(boxes, SCALE, clip);
  writeFileSync(manifest, JSON.stringify({ frames, durationMs: DURATION_MS, union, start: poster + 1, budgetKb: SIZE_BUDGET_KB }));
  return { manifest, boxes };
}

interface Assembled {
  width: number;
  height: number;
  frames: number;
  kb: number;
}

function assemble(manifest: string, theme: Theme): Assembled {
  const py = join(root, 'scripts', 'assemble_demo.py');
  const webp = join(OUT_DIR, `demo-${theme}.webp`);
  const png = join(OUT_DIR, `demo-${theme}.png`);
  const mode = PREVIEW ? ['--scale', '0.5', '--lossy', '40'] : [];
  const run = spawnSync('python3', ['-I', py, manifest, webp, png, ...mode], { encoding: 'utf8' });
  if (run.status !== 0) throw new Error(`${theme}: ${run.stderr.trim() || 'assemble_demo.py failed'}`);
  const out = run.stdout;
  const result = JSON.parse(out.trim().split('\n').at(-1) ?? '{}') as Assembled & { log: string };
  console.log(result.log);
  return result;
}

const keepDir = option('keep');
const dir = keepDir ? resolve(keepDir) : mkdtempSync(join(tmpdir(), 'birka-frames-'));
mkdirSync(dir, { recursive: true });
mkdirSync(OUT_DIR, { recursive: true });
const site = option('url') ? undefined : await serveSite(join(root, 'demo', 'dist'), '/birka');
const browser = await chromium.launch();
try {
  const baseUrl = option('url') ?? site?.url ?? '';
  const results: Assembled[] = [];
  for (const theme of THEMES) {
    const take = await record(browser, baseUrl, theme, dir);
    results.push(assemble(take.manifest, theme));
  }
  const [light, dark] = results;
  if (!light || !dark) throw new Error('both themes are required');
  if (light.width !== dark.width || light.height !== dark.height) {
    throw new Error(`light is ${light.width}x${light.height}, dark is ${dark.width}x${dark.height}: they must match`);
  }
  console.log(`light and dark match: ${light.width}x${light.height}px. Wrote demo-{light,dark}.{webp,png} to ${OUT_DIR}`);
} finally {
  await browser.close();
  site?.close();
  if (!keepDir) rmSync(dir, { recursive: true, force: true });
}
