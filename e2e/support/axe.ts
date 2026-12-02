import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

type AxeResults = Awaited<ReturnType<AxeBuilder['analyze']>>;

/** The attributes an engine reflects as elements: `ariaLabelledByElements` and its siblings. */
const ID_REFERENCES = [
  'aria-activedescendant',
  'aria-controls',
  'aria-describedby',
  'aria-details',
  'aria-errormessage',
  'aria-flowto',
  'aria-labelledby',
  'aria-owns',
];

/**
 * Playwright's Firefox (159, build 1572) dies with a segmentation fault in the content process
 * when a reflected element list such as `ariaLabelledByElements` is read for one element from two
 * script worlds. axe reads it in the page's world, and Playwright reads it in its own world for
 * the accessibility snapshot it takes on every unmet attempt of a retried `expect`. So a wait
 * before or after a scan was enough to crash the page, with any element that has `aria-labelledby`.
 * Writing an attribute again with its own value makes the engine drop the list it keeps for it.
 * Seven lines reproduce the crash without this library and without any script of the page:
 * `setContent('<nav aria-labelledby="h"><h2 id="h">x</h2></nav>')`, `locator('body').ariaSnapshot()`,
 * then `evaluate(() => document.querySelector('nav').ariaLabelledByElements)`.
 */
async function dropReflectedElements(page: Page): Promise<void> {
  if (page.context().browser()?.browserType().name() !== 'firefox') return;
  for (const frame of page.frames()) {
    await frame.evaluate((names) => {
      const rewrite = (root: Document | ShadowRoot): void => {
        for (const el of root.querySelectorAll('*')) {
          for (const name of names) {
            const value = el.getAttribute(name);
            if (value !== null) el.setAttribute(name, value);
          }
          if (el.shadowRoot) rewrite(el.shadowRoot);
        }
      };
      rewrite(document);
    }, ID_REFERENCES);
  }
}

/** axe on the whole page, or on the part of it that `scope` selects. The same in every engine. */
export async function scanWithAxe(page: Page, scope?: string): Promise<AxeResults> {
  const builder = new AxeBuilder({ page });
  await dropReflectedElements(page);
  const results = await (scope ? builder.include(scope) : builder).analyze();
  await dropReflectedElements(page);
  return results;
}
