import type { Locator, Page } from '@playwright/test';

/** Selectors for the demo. One place, so a markup change touches one file. */
export const SEL = {
  heroInput: '#hero-input',
  pgInput: '#pg-input',
  formInput: '#form-tags',
  hookInput: '#hook-tags',
  root: '[data-ti-root]',
  chip: '[data-tag]',
} as const;

export interface Field {
  input: Locator;
  root: Locator;
  chips: Locator;
  listbox: Locator;
  popup: Locator;
  options: Locator;
  status: Locator;
}

/** Everything belonging to one component instance. The `id` prop lands on the root, the input is `<id>-input`. */
export function field(page: Page, rootSelector: string): Field {
  const root = page.locator(rootSelector);
  return {
    input: page.locator(`${rootSelector}-input`),
    root,
    chips: root.locator(SEL.chip),
    listbox: root.getByRole('listbox'),
    popup: root.locator('[data-ti-popup]'),
    options: root.getByRole('option'),
    status: root.getByRole('status'),
  };
}

export const playground = (page: Page) => field(page, SEL.pgInput);

export async function chipLabels(f: Field): Promise<string[]> {
  return (await f.chips.allInnerTexts()).map((t) => t.trim());
}

/** Dispatches a real paste event with clipboard text. Works the same in all three engines. */
export async function paste(input: Locator, text: string): Promise<void> {
  await input.focus();
  await input.evaluate((el, value) => {
    const data = new DataTransfer();
    data.setData('text/plain', value);
    // Firefox ignores clipboardData in the ClipboardEvent constructor, so attach it by hand.
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: data });
    el.dispatchEvent(event);
  }, text);
}

/** Collects console errors and uncaught exceptions for the whole test. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

/** Site routes below the base URL. One place, so a moved page touches one file. */
export const PAGES = {
  home: './',
  playground: 'playground/',
  recipes: 'docs/recipes/',
  gettingStarted: 'docs/getting-started/',
  api: 'docs/reference/api/',
  keyboard: 'docs/reference/keyboard/',
  changelog: 'changelog/',
} as const;

/**
 * Opens a page and waits until the React island around `fieldSelector` is hydrated (Astro removes
 * the `ssr` attribute from an island once it is interactive).
 */
export async function gotoPage(page: Page, path: string, fieldSelector?: string): Promise<void> {
  await page.goto(path);
  // Smooth scrolling would make scroll positions racy in tests.
  await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; }' });
  if (fieldSelector) await hydrated(page, fieldSelector);
}

export async function hydrated(page: Page, fieldSelector: string): Promise<void> {
  const island = page.locator('astro-island:not([ssr])').filter({ has: page.locator(fieldSelector) });
  await island.first().waitFor({ state: 'attached' });
}

/** The playground page: the target of every component behaviour test. */
export async function gotoDemo(page: Page): Promise<void> {
  await gotoPage(page, PAGES.playground, `${SEL.pgInput}-input`);
}

export async function gotoHome(page: Page): Promise<void> {
  await gotoPage(page, PAGES.home, `${SEL.heroInput}-input`);
}

export async function gotoRecipes(page: Page): Promise<void> {
  await gotoPage(page, PAGES.recipes, `${SEL.formInput}-input`);
}

/** A playground control by its label. Exact, because "suggestions" also names listboxes. */
export function control(page: Page, name: string | RegExp): Locator {
  return page.locator('.controls').getByLabel(name, { exact: true });
}

/** Waits for running CSS transitions and animations, so computed colors are final. */
export async function settle(page: Page): Promise<void> {
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))));
}

const THEME_CHOICES = { System: 'auto', Light: 'light', Dark: 'dark' } as const;

/** Picks a theme the way a user does: clicks on the header toggle until it shows the wanted choice. */
export async function chooseTheme(page: Page, name: keyof typeof THEME_CHOICES): Promise<void> {
  const wanted = THEME_CHOICES[name];
  const toggle = page.locator('[data-theme-toggle]').first();
  const html = page.locator('html');
  // The toggle cycles through the choices: at most two clicks reach any of them.
  const current = () => html.getAttribute('data-theme-choice');
  if ((await current()) !== wanted) await toggle.click();
  if ((await current()) !== wanted) await toggle.click();
  if ((await html.getAttribute('data-theme-choice')) !== wanted) throw new Error(`theme toggle never reached ${wanted}`);
}

/**
 * Starts recording layout shifts before the page loads. Call before `goto`, read with `layoutShift`.
 * The Layout Instability API exists in Chromium only.
 */
export async function watchLayoutShift(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const state = { value: 0 };
    (window as unknown as { __cls: typeof state }).__cls = state;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
        if (!entry.hadRecentInput) state.value += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
}

export async function layoutShift(page: Page): Promise<number> {
  // Two frames, so shifts from the last paint are delivered to the observer.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  return page.evaluate(() => (window as unknown as { __cls: { value: number } }).__cls.value);
}
