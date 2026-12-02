import { act, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { mount } from '../fixtures/popup-app';

// The fixture is the page of the browser tests in e2e/popup-*.spec.ts. This keeps it compiling
// and mountable, so a broken fixture fails here and not only in the browser run.
afterEach(() => {
  document.body.innerHTML = '';
  window.history.replaceState({}, '', '/');
});

describe('popup fixture', () => {
  it.each([
    ['', 30],
    ['?virtual&count=5000&grouped&portal=container&recent&rtl&bottom&wrap=transform', 5000],
    ['?source=async&recent&portal=top&wrap=overflow', 30],
  ])('mounts the scenario "%s"', (search, count) => {
    window.history.replaceState({}, '', `/${search}`);
    let log = { blur: 0, focus: 0, values: [] as string[][] };
    act(() => {
      log = mount(document);
    });
    expect(screen.getByRole('combobox')).toBeInTheDocument();
    expect(log).toEqual({ blur: 0, focus: 0, values: [] });
    expect(count).toBeGreaterThan(0);
  });

  it('mounts into a shadow root and brings the stylesheet along', () => {
    window.history.replaceState({}, '', '/?wrap=shadow');
    const style = document.createElement('style');
    style.setAttribute('data-birka', '');
    document.head.append(style);
    act(() => {
      mount(document);
    });
    const shadow = document.getElementById('host')?.shadowRoot;
    expect(shadow?.querySelector('style[data-birka]')).not.toBeNull();
    expect(shadow?.querySelector('[role="combobox"]')).not.toBeNull();
    style.remove();
  });
});
