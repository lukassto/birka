import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import { asyncValidate } from '../../src/async-validate';
import { reorder } from '../../src/reorder';

const input = (): HTMLInputElement => screen.getByRole('combobox');
const chips = (): string[] =>
  [...document.querySelectorAll('[data-tag] [data-ti-tag-label]')].map((el) => el.textContent);
const settle = async (fn: () => void): Promise<void> => {
  await act(async () => {
    fn();
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('tag limit', () => {
  it('replace-last: the input stays editable at the limit and a typed tag replaces the last one', async () => {
    const user = userEvent.setup();
    render(
      <TagsInput
        aria-label="Tags"
        defaultValue={['a', 'b']}
        maxTags={2}
        maxTagsBehavior="replace-last"
      />,
    );
    expect(input().readOnly).toBe(false);
    expect(document.querySelector('[data-ti-root]')).not.toHaveAttribute('data-max-reached');
    await user.type(input(), 'c{Enter}');
    expect(chips()).toEqual(['a', 'c']);
  });

  it('block: the input is read-only at the limit and the root says so', () => {
    render(<TagsInput aria-label="Tags" defaultValue={['a', 'b']} maxTags={2} />);
    expect(input().readOnly).toBe(true);
    expect(document.querySelector('[data-ti-root]')).toHaveAttribute('data-max-reached');
  });

  it('a draft typed while a check runs can still be edited after the verdict fills the limit', async () => {
    const user = userEvent.setup();
    let resolve: (verdict: true) => void = () => undefined;
    const validate = () =>
      new Promise<true | string>((done) => {
        resolve = done;
      });
    render(
      <TagsInput aria-label="Tags" features={[asyncValidate]} validate={validate} maxTags={1} />,
    );
    await user.type(input(), 'a{Enter}');
    await user.type(input(), 'bc');
    expect(input()).toHaveValue('bc');
    await settle(() => {
      resolve(true);
    });
    expect(chips()).toEqual(['a']);
    await user.type(input(), '{Backspace}');
    expect(input()).toHaveValue('b');
  });
});

describe('asynchronous validation', () => {
  it('adds pasted tags in paste order when the verdicts arrive in another order', async () => {
    const resolvers = new Map<string, (verdict: true) => void>();
    const validate = (tag: { label: string }) =>
      new Promise<true | string>((resolve) => resolvers.set(tag.label, resolve));
    render(<TagsInput aria-label="Tags" features={[asyncValidate]} validate={validate} />);
    fireEvent.paste(input(), { clipboardData: { getData: () => 'a,b,c' } });
    expect(document.querySelectorAll('[data-pending]')).toHaveLength(3);
    for (const label of ['c', 'b', 'a']) {
      await settle(() => {
        resolvers.get(label)?.(true);
      });
    }
    expect(chips()).toEqual(['a', 'b', 'c']);
  });

  it('rejects a tag whose validator returns a Promise while the feature is not registered', async () => {
    const user = userEvent.setup();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const onReject = vi.fn();
    render(
      <TagsInput aria-label="Tags" validate={() => Promise.resolve('bad')} onReject={onReject} />,
    );
    await user.type(input(), 'x{Enter}');
    expect(chips()).toEqual([]);
    expect(input()).toHaveValue('x');
    expect(onReject).toHaveBeenCalledWith('x', 'invalid', { count: 1 });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('birka/async-validate'));
  });

  it('reports the text that a rejection puts back into the input through onInputChange', async () => {
    const user = userEvent.setup();
    let reject: (verdict: string) => void = () => undefined;
    const onInputChange = vi.fn();
    render(
      <TagsInput
        aria-label="Tags"
        features={[asyncValidate]}
        validate={() =>
          new Promise<true | string>((done) => {
            reject = done;
          })
        }
        onInputChange={onInputChange}
      />,
    );
    await user.type(input(), 'a{Enter}');
    await settle(() => {
      reject('no');
    });
    expect(input()).toHaveValue('a');
    expect(onInputChange.mock.calls.at(-1)?.[0]).toBe('a');
  });
});

describe('another window', () => {
  it('leaves a mousedown on the input alone when the component lives in an iframe', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const doc = frame.contentDocument!;
    const host = doc.createElement('div');
    doc.body.append(host);
    const root = createRoot(host);
    act(() => {
      root.render(<TagsInput aria-label="Tags" defaultValue={['a']} />);
    });
    const view = frame.contentWindow as unknown as typeof globalThis;
    const press = (selector: string): boolean => {
      const event = new view.MouseEvent('mousedown', { bubbles: true, cancelable: true });
      act(() => {
        doc.querySelector(selector)!.dispatchEvent(event);
      });
      return event.defaultPrevented;
    };
    expect(press('input[role="combobox"]')).toBe(false);
    expect(press('[data-tag]')).toBe(false);
    // The padding of the field is not interactive: the press focuses the input instead.
    expect(press('[data-ti-field]')).toBe(true);
    act(() => {
      root.unmount();
    });
    frame.remove();
  });
});

describe('reordering', () => {
  it('moves a tag past its twin in a controlled string value with duplicates', async () => {
    const user = userEvent.setup();
    function App() {
      const [value, setValue] = useState(['a', 'b', 'a', 'c']);
      return (
        <TagsInput
          aria-label="Tags"
          value={value}
          allowDuplicates
          reorderable
          features={[reorder]}
          onChange={setValue}
        />
      );
    }
    render(<App />);
    const first = document.querySelectorAll<HTMLElement>('[data-tag]')[0]!;
    act(() => {
      first.focus();
    });
    for (let i = 0; i < 3; i += 1) await user.keyboard('{Alt>}{ArrowRight}{/Alt}');
    expect(chips()).toEqual(['b', 'a', 'c', 'a']);
  });

  it('renders no move buttons without the feature, so nothing in the tag can submit a form', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(
      <form>
        <TagsInput aria-label="Tags" defaultValue={['a', 'b']} reorderable moveButtons />
      </form>,
    );
    expect(document.querySelectorAll('[data-ti-move]')).toHaveLength(0);
    for (const button of document.querySelectorAll('form button'))
      expect(button).toHaveAttribute('type', 'button');
  });
});
