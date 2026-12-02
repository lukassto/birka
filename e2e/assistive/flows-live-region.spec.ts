/* eslint-disable @typescript-eslint/no-unnecessary-condition -- the init script runs in a page where globals may be missing */
import { expect, test, type Page } from '@playwright/test';
import { FLOWS } from './flows';
import { dropStale, type Reader } from './speech';

// The screen reader flows (flows.ts) run against a stand-in reader that "speaks" what any screen
// reader is handed by the browser: the focused element's name and role, the live region text, and
// the active option with its position. It needs no OS permission and runs in all three engines, so
// the phrases the real VoiceOver, NVDA and Orca specs expect are checked on every run.
// It is a model of the accessibility API, not a screen reader; the real readers run in
// `pnpm e2e:assistive` and the CI workflow.

declare global {
  interface Window {
    __spoken?: string[];
  }
}

async function install(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const spoken: string[] = [];
    window.__spoken = spoken;
    const optionPhrase = (input: Element): string | null => {
      const id = input.getAttribute('aria-activedescendant');
      const option = id ? document.getElementById(id) : null;
      if (!option) return null;
      const label = (option.textContent ?? '').trim();
      return `${label}, ${option.getAttribute('aria-posinset') ?? '?'} of ${option.getAttribute('aria-setsize') ?? '?'}`;
    };
    document.addEventListener(
      'focusin',
      (e) => {
        const el = e.target as HTMLInputElement;
        if (el.getAttribute?.('role') === 'combobox') {
          const name = document.querySelector(`label[for="${el.id}"]`)?.textContent ?? '';
          spoken.push(`${name}, combobox`);
        }
      },
      true,
    );
    const start = () => {
      new MutationObserver((records) => {
        for (const r of records) {
          const t = r.target as Element;
          if (r.type === 'attributes' && r.attributeName === 'aria-activedescendant') {
            const phrase = optionPhrase(t);
            if (phrase) spoken.push(phrase);
          } else {
            const live = (r.target.nodeType === 3 ? r.target.parentElement : (r.target as Element))?.closest('[role="status"]');
            const text = live?.textContent?.trim();
            if (text) spoken.push(text);
          }
        }
      }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-activedescendant'] });
    };
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start);
  });
}

function liveRegionReader(page: Page): Reader {
  return {
    press: (key) => page.keyboard.press(key),
    type: (text) => page.keyboard.type(text),
    spokenPhraseLog: () => page.evaluate(() => [...(window.__spoken ?? [])]),
    clearSpokenPhraseLog: () => page.evaluate(() => void (window.__spoken = window.__spoken ?? []).splice(0)),
    navigateToWebContent: () => Promise.resolve(),
    capture: (action) => action(),
  };
}

for (const flow of FLOWS) {
  test(`live-region reader: ${flow.name}`, async ({ page }, info) => {
    await install(page);
    await flow.run({ page, reader: liveRegionReader(page), info, name: 'live-region', rereadsLastPhrase: false });
  });
}

// VoiceOver hands out its last phrase again when a command stays silent. The real reader specs
// must never accept such a phrase from before a clear as the answer to the next command.
test('speech from before a clear is dropped from the start of the log', () => {
  const stale = 'v. 3 suggestions available. Use up and down arrows to review.';
  expect(dropStale('3 suggestions available. Use up and down arrows to review.', stale)).toBe('');
  expect(dropStale('Use up and down arrows to review.. JavaScript, 1 of 3', stale)).toBe('JavaScript, 1 of 3');
  expect(dropStale('JavaScript, 1 of 3', stale)).toBe('JavaScript, 1 of 3');
  expect(dropStale('JavaScript, 1 of 3', '')).toBe('JavaScript, 1 of 3');
});
