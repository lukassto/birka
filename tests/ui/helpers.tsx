import { act, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { axe } from 'vitest-axe';
import { expect } from 'vitest';

export const FRUITS = ['Apple', 'Apricot', 'Banana', 'Blueberry', 'Cherry'];

export function setup(ui: ReactElement) {
  const user = userEvent.setup();
  const view = render(ui);
  return { user, ...view };
}

/** Lets the live region finish its clear-then-set cycle. */
export async function flushLive(ms = 400): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

export async function expectNoViolations(container: HTMLElement): Promise<void> {
  const results = await axe(container, { rules: { 'color-contrast': { enabled: false } } });
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}
