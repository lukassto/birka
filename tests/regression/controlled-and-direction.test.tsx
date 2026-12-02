import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import type { TagsInputHandle } from '../../src';
import { asyncValidate } from '../../src/async-validate';
import { history } from '../../src/history';

const input = (): HTMLInputElement => screen.getByRole('combobox');
const chipEls = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-tag]')];
const chips = (): string[] =>
  chipEls().map((el) => el.querySelector('[data-ti-tag-label]')?.textContent ?? '');

describe('direction of the arrow keys on a tag', () => {
  it.each([
    ['a direction set in CSS', { style: { direction: 'rtl' } as const }],
    ['a dir attribute on an ancestor', { dir: 'rtl' }],
  ])('follows %s, like the input does', async (_name, wrapper) => {
    const user = userEvent.setup();
    render(
      <div {...wrapper}>
        <TagsInput aria-label="Tags" defaultValue={['a', 'b', 'c']} />
      </div>,
    );
    act(() => {
      chipEls()[1]!.focus();
    });
    // Right to left: the previous tag is on the right.
    await user.keyboard('{ArrowRight}');
    expect(chipEls()[0]).toHaveFocus();
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(chipEls()[2]).toHaveFocus();
  });

  it('keeps left to right when the option says so inside a right-to-left page', async () => {
    const user = userEvent.setup();
    render(
      <div dir="rtl">
        <TagsInput aria-label="Tags" dir="ltr" defaultValue={['a', 'b', 'c']} />
      </div>,
    );
    act(() => {
      chipEls()[1]!.focus();
    });
    await user.keyboard('{ArrowRight}');
    expect(chipEls()[2]).toHaveFocus();
  });
});

describe('a controlled value changed from outside', () => {
  function Controlled({ features = [] as (typeof history)[], onChange = vi.fn() }) {
    const [value, setValue] = useState(['a', 'b', 'c']);
    return (
      <>
        <TagsInput
          aria-label="Tags"
          value={value}
          features={features}
          history={features.length > 0}
          onChange={(next) => {
            onChange(next);
            setValue(next);
          }}
        />
        <button
          onClick={() => {
            setValue(['x', 'y']);
          }}
        >
          replace
        </button>
      </>
    );
  }

  it('forgets a selection of tags that are gone, so Backspace starts over on the new tags', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    await user.click(input());
    await user.keyboard('{Control>}a{/Control}');
    expect(document.querySelectorAll('[data-selected]')).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'replace' }));
    expect(document.querySelectorAll('[data-selected]')).toHaveLength(0);
    await user.click(input());
    // Two-step Backspace on the new value: mark the last tag, then remove it.
    await user.keyboard('{Backspace}{Backspace}');
    expect(chips()).toEqual(['x']);
    expect(onChange).toHaveBeenLastCalledWith(['x']);
  });

  it('undo takes back changes made in the component, never the one made outside', async () => {
    const user = userEvent.setup();
    render(<Controlled features={[history]} />);
    await user.type(input(), 'd{Enter}');
    expect(chips()).toEqual(['a', 'b', 'c', 'd']);
    await user.click(screen.getByRole('button', { name: 'replace' }));
    await user.click(input());
    await user.keyboard('{Control>}z{/Control}');
    // Nothing to undo: the history ended with the outside change.
    expect(chips()).toEqual(['x', 'y']);
    await user.type(input(), 'z{Enter}');
    await user.keyboard('{Control>}z{/Control}');
    expect(chips()).toEqual(['x', 'y']);
    await user.keyboard('{Control>}z{/Control}');
    expect(chips()).toEqual(['x', 'y']);
  });

  it('keeps the history when the owner hands back exactly what the component reported', async () => {
    const user = userEvent.setup();
    render(<Controlled features={[history]} />);
    await user.type(input(), 'd{Enter}');
    await user.type(input(), 'e{Enter}');
    await user.keyboard('{Control>}z{/Control}{Control>}z{/Control}');
    expect(chips()).toEqual(['a', 'b', 'c']);
  });
});

describe('commit() with an asynchronous validator', () => {
  const pendingCheck = () => {
    let settle: (verdict: true | string) => void = () => undefined;
    const validate = () =>
      new Promise<true | string>((resolve) => {
        settle = resolve;
      });
    return {
      validate,
      settle: (verdict: true | string) => {
        settle(verdict);
      },
    };
  };

  it.each([
    ['true once the tag is accepted', true as const, true, ['a']],
    ['false when the check rejects it', 'taken', false, []],
  ])('resolves to %s, not before the verdict', async (_name, verdict, expected, value) => {
    const user = userEvent.setup();
    const check = pendingCheck();
    const ref = createRef<TagsInputHandle>();
    render(
      <TagsInput
        ref={ref}
        aria-label="Tags"
        features={[asyncValidate]}
        validate={check.validate}
      />,
    );
    await user.type(input(), 'a');
    let done: boolean | undefined;
    let result: Promise<void> = Promise.resolve();
    act(() => {
      result = ref.current!.commit().then((ok) => {
        done = ok;
      });
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(done).toBeUndefined();
    await act(async () => {
      check.settle(verdict);
      await result;
    });
    expect(done).toBe(expected);
    expect(chips()).toEqual(value);
  });
});
