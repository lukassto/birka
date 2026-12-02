import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import type { TagsInputProps } from '../../src';
import { portal as portalFeature } from '../../src/portal';
import { expectNoViolations, FRUITS } from './helpers';
import { mockLayout, unmockLayout } from './layout-mock';

const css = readFileSync(resolve(__dirname, '../../src/ui/styles.css'), 'utf8');
const combobox = () => screen.getByRole('combobox');
const popup = () => document.querySelector<HTMLElement>('[data-ti-popup]')!;
const root = () => document.querySelector<HTMLElement>('[data-ti-root]')!;

const FEATURES = [portalFeature];

function Field(props: Partial<TagsInputProps>) {
  return <TagsInput aria-label="Tags" suggestions={FRUITS} features={FEATURES} {...props} />;
}

/** Gives jsdom the Popover API. Returns what happened to the popup. */
function mockPopover() {
  const open = new Set<Element>();
  const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
  proto.showPopover = vi.fn(function (this: HTMLElement) {
    open.add(this);
  });
  proto.hidePopover = vi.fn(function (this: HTMLElement) {
    open.delete(this);
  });
  // eslint-disable-next-line @typescript-eslint/unbound-method -- called with the element below
  const matches = Element.prototype.matches;
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
    this: Element,
    selector: string,
  ) {
    return selector === ':popover-open' ? open.has(this) : matches.call(this, selector);
  });
  return {
    open,
    restore: () => {
      delete proto.showPopover;
      delete proto.hidePopover;
    },
  };
}

let layout: ReturnType<typeof mockLayout>;

beforeEach(() => {
  layout = mockLayout();
});

afterEach(() => {
  // Unmount first: the portals live in elements that this file adds to the body.
  cleanup();
  unmockLayout();
  document.body.innerHTML = '';
});

describe('portal into a container', () => {
  it('renders the popup inside the container, within a themed holder', async () => {
    const container = document.createElement('div');
    document.body.append(container);
    render(<Field portal={container} />);
    const holder = container.querySelector('[data-ti-portal]');
    expect(holder?.querySelector('[data-ti-popup]')).toBe(popup());
    expect(root().contains(popup())).toBe(false);
    expect(popup()).not.toHaveAttribute('popover');
    await userEvent.setup().click(combobox());
    expect(popup()).not.toHaveAttribute('hidden');
    expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length);
  });

  it.each([
    ['a function', (el: HTMLElement) => () => el],
    ['an object', (el: HTMLElement) => ({ container: el })],
    ['an object with a function', (el: HTMLElement) => ({ container: () => el })],
  ])('accepts %s', (_, make) => {
    const container = document.createElement('div');
    document.body.append(container);
    render(<Field portal={make(container)} />);
    expect(container.contains(popup())).toBe(true);
  });

  it('stays in place while the container does not exist, then moves', () => {
    const container = document.createElement('div');
    document.body.append(container);
    let target: HTMLElement | null = null;
    const get = () => target;
    const { rerender } = render(<Field portal={get} />);
    // No container yet: the end of the document is the fallback.
    expect(document.body.lastElementChild).toHaveAttribute('data-ti-portal');
    target = container;
    rerender(<Field portal={() => target} />);
    expect(container.contains(popup())).toBe(true);
  });

  it('keeps aria-controls and aria-activedescendant valid across the portal', async () => {
    const user = userEvent.setup();
    render(<Field portal={document.body} />);
    await user.click(combobox());
    await user.keyboard('{ArrowDown}');
    const listbox = document.getElementById(combobox().getAttribute('aria-controls')!);
    expect(listbox).toHaveAttribute('role', 'listbox');
    expect(popup().contains(listbox)).toBe(true);
    const active = document.getElementById(combobox().getAttribute('aria-activedescendant')!);
    expect(active).toHaveAttribute('role', 'option');
    expect(combobox()).not.toHaveAttribute('aria-owns');
    expect(combobox()).toHaveAttribute('aria-expanded', 'true');
  });

  it('selects with a click in the popup without a blur', async () => {
    const user = userEvent.setup();
    const onBlur = vi.fn();
    const onChange = vi.fn();
    render(<Field portal={document.body} onBlur={onBlur} onChange={onChange} />);
    await user.click(combobox());
    await user.click(screen.getByRole('option', { name: 'Banana' }));
    expect(onChange).toHaveBeenLastCalledWith(['Banana'], expect.anything());
    expect(combobox()).toHaveFocus();
    expect(onBlur).not.toHaveBeenCalled();
  });

  it('does not let a press on the padding of the popup take the focus', async () => {
    const user = userEvent.setup();
    const onBlur = vi.fn();
    render(<Field portal={document.body} onBlur={onBlur} />);
    await user.click(combobox());
    await user.pointer({ keys: '[MouseLeft]', target: popup() });
    expect(combobox()).toHaveFocus();
    expect(popup()).not.toHaveAttribute('hidden');
    expect(onBlur).not.toHaveBeenCalled();
  });

  it('treats focus inside the portalled popup as inside the component', async () => {
    const user = userEvent.setup();
    const onBlur = vi.fn();
    const onFocus = vi.fn();
    render(
      <Field
        portal={document.body}
        onBlur={onBlur}
        onFocus={onFocus}
        renderEmpty={() => <button type="button">Help</button>}
        allowCreate={false}
      />,
    );
    await user.type(combobox(), 'zzz');
    const help = await screen.findByRole('button', { name: 'Help', hidden: true });
    act(() => {
      help.focus();
    });
    expect(onBlur).not.toHaveBeenCalled();
    expect(popup()).not.toHaveAttribute('hidden');
    act(() => {
      combobox().focus();
    });
    expect(onFocus).toHaveBeenCalledTimes(1);
    await user.click(document.body);
    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(popup()).toHaveAttribute('hidden');
  });

  it('copies the resolved tokens and inherited text properties onto the holder', async () => {
    render(
      <div style={{ colorScheme: 'dark', direction: 'rtl' }}>
        <Field
          portal={document.body}
          style={{
            ['--ti-popup-bg' as string]: 'rgb(1, 2, 3)',
            ['--ti-later-part' as string]: '2px',
          }}
        />
      </div>,
    );
    const holder = document.querySelector<HTMLElement>('[data-ti-portal]')!;
    expect(holder.style.getPropertyValue('--ti-popup-bg')).toBe('');
    await userEvent.setup().click(combobox());
    expect(holder.style.getPropertyValue('--ti-popup-bg')).toBe('rgb(1, 2, 3)');
    expect(holder.style.getPropertyValue('direction')).toBe('rtl');
    // Any public variable is copied, no list of names is involved. Unset ones stay unset.
    expect(holder.style.getPropertyValue('--ti-later-part')).toBe('2px');
    expect(holder.style.getPropertyValue('--ti-bg')).toBe('');
  });

  it('warns when the container is in another tree than the input', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({ mode: 'open' });
    render(<Field portal={shadow} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('`portal` container'));
    expect(shadow.querySelector('[data-ti-popup]')).not.toBeNull();
  });

  it('has no axe violations and survives StrictMode', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const user = userEvent.setup();
    const { unmount, container } = render(
      <StrictMode>
        <main>
          <Field portal={() => document.getElementById('layer')} />
          <div id="layer" />
        </main>
      </StrictMode>,
    );
    expect(document.querySelectorAll('[data-ti-popup]')).toHaveLength(1);
    await user.click(combobox());
    await user.keyboard('{ArrowDown}');
    expect(document.getElementById('layer')?.contains(popup())).toBe(true);
    await expectNoViolations(container);
    unmount();
    expect(document.querySelector('[data-ti-portal]')).toBeNull();
    expect(error).not.toHaveBeenCalled();
  });
});

describe('portal into the top layer', () => {
  it('shows and hides the popup as a manual popover and leaves it in place', async () => {
    const popover = mockPopover();
    const user = userEvent.setup();
    render(<Field portal />);
    expect(popup()).toHaveAttribute('popover', 'manual');
    expect(root().contains(popup())).toBe(true);
    expect(document.querySelector('[data-ti-portal]')).toBeNull();
    expect(popover.open.has(popup())).toBe(false);
    await user.click(combobox());
    expect(popover.open.has(popup())).toBe(true);
    await user.keyboard('{Escape}');
    expect(popover.open.has(popup())).toBe(false);
    popover.restore();
  });

  it('falls back to a portal at the end of the document without the Popover API', () => {
    render(<Field portal />);
    expect(popup()).not.toHaveAttribute('popover');
    expect(document.body.lastElementChild).toHaveAttribute('data-ti-portal');
    expect(document.body.lastElementChild?.contains(popup())).toBe(true);
  });

  it('survives a popover call that throws', async () => {
    const popover = mockPopover();
    (HTMLElement.prototype as unknown as { showPopover: () => void }).showPopover = () => {
      throw new DOMException('not connected', 'InvalidStateError');
    };
    render(<Field portal />);
    await userEvent.setup().click(combobox());
    // jsdom hides `[popover]` elements that are not open, a browser shows the popup in place.
    expect(screen.getAllByRole('option', { hidden: true })).toHaveLength(FRUITS.length);
    expect(popup()).not.toHaveAttribute('hidden');
    popover.restore();
  });
});

describe('scripted position', () => {
  it('places the popup below the field with the width of the field', async () => {
    render(<Field portal={document.body} />);
    expect(popup().style.position).toBe('');
    await userEvent.setup().click(combobox());
    const s = popup().style;
    expect([s.position, s.left, s.top, s.width]).toEqual(['fixed', '50px', '74px', '300px']);
    expect(popup()).toHaveAttribute('data-side', 'bottom');
    // No max-height from a stylesheet here, so the room below the field is the limit.
    expect(s.maxHeight).toBe(`${String(600 - 4 - 74)}px`);
  });

  it('flips above when there is no room below and limits the height when it fits nowhere', async () => {
    layout.field.top = 520;
    render(<Field portal={document.body} />);
    const user = userEvent.setup();
    await user.click(combobox());
    expect(popup()).toHaveAttribute('data-side', 'top');
    expect(popup().style.top).toBe(`${String(520 - 4 - 100)}px`);
    await user.keyboard('{Escape}');
    // A smaller max-height from the stylesheet stays in charge.
    const real = window.getComputedStyle.bind(window);
    const styles = vi
      .spyOn(window, 'getComputedStyle')
      .mockImplementation((el, pseudo) =>
        el === popup() ? ({ maxHeight: '256px' } as CSSStyleDeclaration) : real(el, pseudo),
      );
    await user.keyboard('{ArrowDown}');
    expect(popup().style.maxHeight).toBe('');
    styles.mockRestore();
    await user.keyboard('{Escape}');
    layout.popupHeight = 900;
    layout.field.top = 100;
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      maxHeight: '1000px',
      getPropertyValue: () => '',
    } as unknown as CSSStyleDeclaration);
    await user.keyboard('{ArrowDown}');
    expect(popup()).toHaveAttribute('data-side', 'bottom');
    expect(popup().style.maxHeight).toBe(`${String(600 - 4 - 134)}px`);
  });

  it('follows scrolling and resizing, one update per frame', async () => {
    render(<Field portal={document.body} />);
    await userEvent.setup().click(combobox());
    layout.field.top = 140;
    window.dispatchEvent(new Event('scroll'));
    window.dispatchEvent(new Event('resize'));
    await act(() => new Promise((done) => requestAnimationFrame(done)));
    expect(popup().style.top).toBe('174px');
  });

  it('accounts for a containing block that is not the viewport', async () => {
    // A transformed ancestor of the container moves the origin of fixed positioning.
    layout.origin = { left: 30, top: 10 };
    render(<Field portal={document.body} />);
    await userEvent.setup().click(combobox());
    expect([popup().style.left, popup().style.top]).toEqual(['20px', '64px']);
    const box = popup().getBoundingClientRect();
    expect([box.left, box.top]).toEqual([50, 74]);
  });

  it('removes its styles and listeners when the popup closes', async () => {
    const user = userEvent.setup();
    render(<Field portal={document.body} />);
    await user.click(combobox());
    await user.keyboard('{Escape}');
    expect(popup().getAttribute('style') ?? '').toBe('');
    expect(popup()).not.toHaveAttribute('data-side');
  });

  it('leaves an inline popup to the stylesheet', async () => {
    render(<Field />);
    await userEvent.setup().click(combobox());
    expect(popup().getAttribute('style')).toBeNull();
    expect(root().contains(popup())).toBe(true);
  });
});

describe('active option', () => {
  it('scrolls into view inside the popup, without a portal too', async () => {
    const user = userEvent.setup();
    layout.viewport = 60;
    render(<Field maxSuggestions={5} />);
    await user.click(combobox());
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}');
    // Four 20px rows in a 60px viewport: the fourth needs 20px of scrolling.
    expect(popup().scrollTop).toBe(20);
    await user.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}');
    expect(popup().scrollTop).toBe(0);
  });
});

describe('server rendering', () => {
  it.each([[true], [{ container: null }], [() => document.body]] as const)(
    'renders the popup in place and hydrates without a mismatch (%s)',
    async (portal) => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const ui = <Field id="ssr" portal={portal} />;
      const html = renderToString(ui);
      expect(html).toContain('data-ti-popup');
      expect(html).not.toContain('data-ti-portal=""');
      const host = document.createElement('div');
      host.innerHTML = html;
      document.body.append(host);
      const hydrated = await act(() => hydrateRoot(host, ui));
      // React 18 warns about layout effects in `renderToString` whenever a `document` exists,
      // as it does in this test environment. A real server has none, and React 19 dropped it.
      const real = error.mock.calls.filter(
        ([message]) => !String(message).includes('useLayoutEffect does nothing on the server'),
      );
      expect(real).toEqual([]);
      expect(document.querySelectorAll('[data-ti-popup]')).toHaveLength(1);
      act(() => {
        hydrated.unmount();
      });
    },
  );
});

describe('stylesheet', () => {
  it('defines the private variables on the portal holder as on the root', () => {
    expect(css).toMatch(/\[data-ti-portal\],\n\[data-ti-root\] \{\n {2}--_bg:/);
  });
});

describe('without the feature', () => {
  it('keeps the popup in place and names the missing feature in development', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<Field portal features={[]} />);
    await userEvent.setup().click(combobox());
    expect(root().contains(popup())).toBe(true);
    expect(popup()).not.toHaveAttribute('popover');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('birka/portal'));
  });
});
