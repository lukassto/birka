import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef, StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import type { TagsInputHandle } from '../../src';
import { asyncValidate } from '../../src/async-validate';
import { history } from '../../src/history';
import { expectNoViolations, flushLive, setup } from '../ui/helpers';
import { chipLabels, expectOrder, status } from './helpers';

interface Call {
  label: string;
  signal: AbortSignal;
  resolve: (v: true | string) => void;
  reject: (e: unknown) => void;
}

/** A validator that stays open until the test settles each call by hand. */
function controlled() {
  const calls: Call[] = [];
  const validate = vi.fn((tag: { label: string }, ctx: { signal: AbortSignal }) => {
    return new Promise<true | string>((resolve, reject) => {
      calls.push({ label: tag.label, signal: ctx.signal, resolve, reject });
    });
  });
  return { calls, validate };
}

const settle = async (fn: () => void): Promise<void> => {
  await act(async () => {
    fn();
    await Promise.resolve();
    await Promise.resolve();
  });
};

const base = { 'aria-label': 'Tags', features: [asyncValidate] } as const;
const input = (): HTMLElement => screen.getByRole('combobox');
const pending = (): string[] =>
  [...document.querySelectorAll('[data-pending]')].map((el) =>
    el.textContent.replace('×', '').trim(),
  );

describe('pending state', () => {
  it('shows a pending chip, keeps it out of the value and the form, and settles to a real tag', async () => {
    const { calls, validate } = controlled();
    const onChange = vi.fn();
    const { user, container } = setup(
      <form>
        <TagsInput {...base} name="t" validate={validate} onChange={onChange} />
      </form>,
    );
    await user.type(input(), 'alice,');
    expect(pending()).toEqual(['alice']);
    expect(document.querySelector('[data-pending]')).toHaveAttribute('aria-busy', 'true');
    expect(chipLabels()).toEqual([]);
    expect(onChange).not.toHaveBeenCalled();
    expect(new FormData(container.querySelector('form')!).getAll('t')).toEqual([]);
    expect(input()).toHaveValue('');
    await flushLive();
    expect(status()).toBe('Checking alice.');
    await settle(() => {
      calls[0]!.resolve(true);
    });
    expect(pending()).toEqual([]);
    expectOrder(['alice']);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(['alice'], expect.objectContaining({ reason: 'add' }));
    expect(new FormData(container.querySelector('form')!).getAll('t')).toEqual(['alice']);
  });

  it('passes an AbortSignal and the current tags to the validator', async () => {
    const { validate } = controlled();
    const { user } = setup(<TagsInput {...base} defaultValue={['x']} validate={validate} />);
    await user.type(input(), 'y,');
    const [tag, ctx] = validate.mock.calls[0]!;
    expect(tag.label).toBe('y');
    expect(ctx.signal.aborted).toBe(false);
    expect((ctx as unknown as { tags: unknown[] }).tags).toHaveLength(1);
  });

  it('rejects with the reason, puts the text back and reports it', async () => {
    const { calls, validate } = controlled();
    const onReject = vi.fn();
    const { user } = setup(<TagsInput {...base} validate={validate} onReject={onReject} />);
    await user.type(input(), 'bob,');
    await settle(() => {
      calls[0]!.resolve('Name is taken');
    });
    expect(pending()).toEqual([]);
    expectOrder([]);
    expect(input()).toHaveValue('bob');
    expect(input()).toHaveAttribute('aria-invalid', 'true');
    expect(document.querySelector('[data-ti-error]')).toHaveTextContent(
      'bob was not added: Name is taken',
    );
    expect(onReject).toHaveBeenCalledWith('bob', 'invalid', { count: 1 });
    await flushLive();
    expect(status()).toBe('bob was not added: Name is taken');
  });

  it('treats a thrown error as a rejection with its message', async () => {
    const { calls, validate } = controlled();
    const { user } = setup(<TagsInput {...base} validate={validate} />);
    await user.type(input(), 'bob,');
    await settle(() => {
      calls[0]!.reject(new Error('Network down'));
    });
    expect(document.querySelector('[data-ti-error]')).toHaveTextContent('Network down');
  });

  it('cancels from the chip button: the signal aborts and a late verdict is ignored', async () => {
    const { calls, validate } = controlled();
    const onChange = vi.fn();
    const { user } = setup(<TagsInput {...base} validate={validate} onChange={onChange} />);
    await user.type(input(), 'a,');
    await user.click(screen.getByRole('button', { name: 'Cancel checking a' }));
    expect(calls[0]!.signal.aborted).toBe(true);
    expect(pending()).toEqual([]);
    await settle(() => {
      calls[0]!.resolve(true);
    });
    expectOrder([]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('resolves several checks in any order, each exactly once, and keeps the typed order', async () => {
    const { calls, validate } = controlled();
    const onChange = vi.fn();
    const { user } = setup(<TagsInput {...base} validate={validate} onChange={onChange} />);
    await user.type(input(), 'a,b,c,');
    expect(pending()).toEqual(['a', 'b', 'c']);
    await settle(() => {
      calls[2]!.resolve(true);
    });
    await settle(() => {
      calls[0]!.resolve('no');
    });
    await settle(() => {
      calls[1]!.resolve(true);
    });
    expectOrder(['b', 'c']);
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(pending()).toEqual([]);
  });

  it('rejects a duplicate of a pending tag and counts pending towards maxTags', async () => {
    const { validate } = controlled();
    const onReject = vi.fn();
    const { user } = setup(
      <TagsInput {...base} maxTags={2} validate={validate} onReject={onReject} />,
    );
    await user.type(input(), 'a,A,');
    expect(onReject).toHaveBeenCalledWith('A', 'duplicate', expect.anything());
    await user.clear(input());
    await user.type(input(), 'b,c,');
    expect(pending()).toEqual(['a', 'b']);
    expect(onReject).toHaveBeenCalledWith('c', 'max', expect.anything());
  });

  it('does not satisfy required until a tag is confirmed', async () => {
    const { calls, validate } = controlled();
    const { user, container } = setup(
      <form>
        <TagsInput {...base} required name="t" validate={validate} />
      </form>,
    );
    await user.type(input(), 'a,');
    expect(container.querySelector('form')!.checkValidity()).toBe(false);
    await settle(() => {
      calls[0]!.resolve(true);
    });
    expect(container.querySelector('form')!.checkValidity()).toBe(true);
  });

  it('clears pending checks on clear() and aborts them', async () => {
    const { calls, validate } = controlled();
    const ref = createRef<TagsInputHandle>();
    const { user } = setup(<TagsInput {...base} ref={ref} validate={validate} />);
    await user.type(input(), 'a,b,');
    act(() => {
      ref.current?.clear();
    });
    expect(calls.every((c) => c.signal.aborted)).toBe(true);
    expect(pending()).toEqual([]);
  });

  it('aborts every running check on unmount and ignores late verdicts', async () => {
    const { calls, validate } = controlled();
    const onChange = vi.fn();
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { user, unmount } = setup(
      <TagsInput {...base} validate={validate} onChange={onChange} />,
    );
    await user.type(input(), 'a,b,');
    unmount();
    expect(calls.every((c) => c.signal.aborted)).toBe(true);
    await act(async () => {
      calls.forEach((c) => {
        c.resolve(true);
      });
      await Promise.resolve();
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it('is StrictMode safe: one validator call and one change per tag', async () => {
    const { calls, validate } = controlled();
    const onChange = vi.fn();
    const { user } = setup(
      <StrictMode>
        <TagsInput {...base} validate={validate} onChange={onChange} />
      </StrictMode>,
    );
    await user.type(input(), 'a,');
    expect(validate).toHaveBeenCalledTimes(1);
    await settle(() => {
      calls[0]!.resolve(true);
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    expectOrder(['a']);
  });

  it('keeps the popup open and the draft while a check settles', async () => {
    const { calls, validate } = controlled();
    const { user } = setup(
      <TagsInput {...base} validate={validate} suggestions={['alpha', 'beta']} />,
    );
    await user.type(input(), 'z,');
    await user.type(input(), 'al');
    expect(input()).toHaveAttribute('aria-expanded', 'true');
    await settle(() => {
      calls[0]!.resolve(true);
    });
    expect(input()).toHaveValue('al');
    expect(input()).toHaveAttribute('aria-expanded', 'true');
  });

  it('handles a paste of 1000 items and settles them all', async () => {
    const { calls, validate } = controlled();
    const onChange = vi.fn();
    const { user } = setup(
      <TagsInput {...base} maxPasteItems={1000} validate={validate} onChange={onChange} />,
    );
    await user.click(input());
    await user.paste(Array.from({ length: 1000 }, (_, i) => `t${String(i)}`).join(', '));
    expect(calls).toHaveLength(1000);
    expect(document.querySelectorAll('[data-pending]')).toHaveLength(1000);
    await settle(() => {
      calls.forEach((c, i) => {
        c.resolve(i % 2 === 0 ? true : 'odd');
      });
    });
    expect(chipLabels()).toHaveLength(500);
    expect(onChange).toHaveBeenCalledTimes(500);
  }, 60_000);

  it('uses synchronous validators exactly as before', async () => {
    const { user } = setup(
      <TagsInput {...base} validate={(tag) => (tag.label === 'bad' ? 'Not allowed' : true)} />,
    );
    await user.type(input(), 'good,bad,');
    expectOrder(['good']);
    expect(input()).toHaveValue('bad');
    expect(document.querySelector('[data-pending]')).toBeNull();
  });

  it('validateAsync() awaits every verdict and reports the failures', async () => {
    const ref = createRef<TagsInputHandle>();
    render(
      <TagsInput
        {...base}
        ref={ref}
        defaultValue={['ok', 'bad']}
        validate={(tag) => Promise.resolve(tag.label === 'bad' ? 'rejected' : (true as const))}
      />,
    );
    const report = await ref.current!.validateAsync!();
    expect(report.valid).toBe(false);
    expect(report.errors.map((e) => [e.tag.label, e.message])).toEqual([['bad', 'rejected']]);
  });

  it('works together with history: only the confirmed tag is one undo step', async () => {
    const { calls, validate } = controlled();
    const { user } = setup(
      <TagsInput {...base} features={[history, asyncValidate]} history validate={validate} />,
    );
    await user.type(input(), 'a,');
    await user.keyboard('{Control>}z{/Control}');
    expect(pending()).toEqual(['a']);
    await settle(() => {
      calls[0]!.resolve(true);
    });
    expectOrder(['a']);
    await user.keyboard('{Control>}z{/Control}');
    expectOrder([]);
  });

  it('localises the status, the cancel label and the rejection', async () => {
    const { de } = await import('../../src/locales/de');
    const { calls, validate } = controlled();
    const { user } = setup(<TagsInput {...base} messages={de} locale="de" validate={validate} />);
    await user.type(input(), 'x,');
    expect(screen.getByRole('button', { name: 'Prüfung von x abbrechen' })).toBeInTheDocument();
    await settle(() => {
      calls[0]!.resolve('vergeben');
    });
    expect(document.querySelector('[data-ti-error]')).toHaveTextContent(
      'x wurde nicht hinzugefügt: vergeben',
    );
  });

  it('has no axe violations with pending chips, also in right-to-left', async () => {
    const { validate } = controlled();
    const { user, container } = setup(<TagsInput {...base} dir="rtl" validate={validate} />);
    await user.type(input(), 'a,b,');
    await expectNoViolations(container);
  });

  it('survives rapid typing while checks resolve between keystrokes', async () => {
    const { calls, validate } = controlled();
    const { user } = setup(<TagsInput {...base} validate={validate} />);
    for (const word of ['a', 'b', 'c', 'd', 'e', 'f']) {
      await user.type(input(), `${word},`);
      const last = calls.at(-1)!;
      await settle(() => {
        last.resolve(word === 'c' ? 'nope' : true);
      });
    }
    // The rejected text came back into the empty field, so the next word was typed after it.
    expectOrder(['a', 'b', 'cd', 'e', 'f']);
    expect(input()).toHaveValue('');
  });

  it('blocks Enter on a pending commit from adding twice', async () => {
    const { validate } = controlled();
    const { user } = setup(<TagsInput {...base} validate={validate} />);
    await user.type(input(), 'a{Enter}');
    await user.type(input(), 'a{Enter}');
    expect(validate).toHaveBeenCalledTimes(1);
  });

  it('keeps IME composition from committing early', () => {
    const { validate } = controlled();
    setup(<TagsInput {...base} validate={validate} />);
    fireEvent.compositionStart(input());
    fireEvent.change(input(), { target: { value: 'ni,' } });
    fireEvent.compositionEnd(input());
    expect(validate).not.toHaveBeenCalled();
  });
});

describe('editing with an asynchronous validator', () => {
  const chip = (): HTMLElement => document.querySelector<HTMLElement>('[data-tag]')!;
  const editTo = async (user: ReturnType<typeof setup>['user'], text: string): Promise<void> => {
    await user.dblClick(chip());
    const editor = document.querySelector<HTMLInputElement>('[data-ti-edit]')!;
    await user.clear(editor);
    await user.type(editor, `${text}{Enter}`);
  };

  it('marks the tag as busy with its old label, then saves the new one', async () => {
    const { calls, validate } = controlled();
    const onEdit = vi.fn();
    const onChange = vi.fn();
    const { user } = setup(
      <TagsInput
        {...base}
        editable
        defaultValue={['alice']}
        validate={validate}
        onEdit={onEdit}
        onChange={onChange}
      />,
    );
    await editTo(user, 'bob');
    expect(calls.map((c) => c.label)).toEqual(['bob']);
    expect(chipLabels()).toEqual(['alice']);
    expect(chip()).toHaveAttribute('aria-busy', 'true');
    expect(chip()).toHaveAttribute('data-pending');
    expect(document.querySelector('[data-ti-edit]')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    await settle(() => {
      calls[0]!.resolve(true);
    });
    expect(chipLabels()).toEqual(['bob']);
    expect(chip()).not.toHaveAttribute('aria-busy');
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(['bob'], expect.objectContaining({ reason: 'edit' }));
  });

  it('keeps the old label and shows the reason when the check fails', async () => {
    const { calls, validate } = controlled();
    const onReject = vi.fn();
    const { user } = setup(
      <TagsInput
        {...base}
        editable
        defaultValue={['alice']}
        validate={validate}
        onReject={onReject}
      />,
    );
    await editTo(user, 'bob');
    await settle(() => {
      calls[0]!.resolve('taken');
    });
    expect(chipLabels()).toEqual(['alice']);
    expect(chip()).not.toHaveAttribute('data-pending');
    expect(document.querySelector('[data-ti-error]')).toHaveTextContent('bob was not saved: taken');
    expect(onReject).toHaveBeenCalledWith('bob', 'invalid', { count: 1 });
  });

  it('aborts the running check when the tag is edited again', async () => {
    const { calls, validate } = controlled();
    const { user } = setup(
      <TagsInput {...base} editable defaultValue={['alice']} validate={validate} />,
    );
    await editTo(user, 'bob');
    await user.dblClick(chip());
    expect(calls[0]!.signal.aborted).toBe(true);
    expect(chip()).not.toHaveAttribute('data-pending');
    await settle(() => {
      calls[0]!.resolve(true);
    });
    expect(chipLabels()).toEqual(['alice']);
  });
});
