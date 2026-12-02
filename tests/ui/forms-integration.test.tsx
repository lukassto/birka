import { act, screen } from '@testing-library/react';
import * as React from 'react';
import { renderToString } from 'react-dom/server';
import { Controller, useForm } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import { de } from '../../src/locales/de';
import { ru } from '../../src/locales/ru';
import { setup } from './helpers';

const base = { 'aria-label': 'Tags' } as const;
const tick = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 5));
  });
/** The text input carries the validity: there is no hidden stand-in the browser could focus. */
const field = () => screen.getByRole<HTMLInputElement>('combobox');
const chips = () => screen.queryAllByRole('listitem').map((c) => c.textContent.replace('×', ''));

describe('form attribute', () => {
  it('associates the value and the text input with a form elsewhere', async () => {
    const { user } = setup(
      <>
        <form id="outside" />
        <TagsInput {...base} form="outside" name="tags" defaultValue={['a', 'b']} required />
      </>,
    );
    const form = document.getElementById('outside') as HTMLFormElement;
    expect(new FormData(form).getAll('tags')).toEqual(['a', 'b']);
    expect(field().form).toBe(form);
    // The text input has no name, so being associated never submits the draft.
    await user.type(screen.getByRole('combobox'), 'draft');
    expect([...new FormData(form).keys()]).toEqual(['tags', 'tags']);
  });

  it('resets with a form elsewhere in the document', async () => {
    const { user } = setup(
      <>
        <form id="outside">
          <button type="reset">reset</button>
        </form>
        <TagsInput {...base} form="outside" name="tags" defaultValue={['a']} />
      </>,
    );
    await user.type(screen.getByRole('combobox'), 'b{Enter}');
    expect(chips()).toEqual(['a', 'b']);
    await user.click(screen.getByRole('button', { name: 'reset' }));
    await tick();
    expect(chips()).toEqual(['a']);
  });
});

describe('reset', () => {
  it('form.reset() restores defaultValue, clears the draft and reports the reason', async () => {
    const onChange = vi.fn();
    const { user, container } = setup(
      <form>
        <TagsInput {...base} name="tags" defaultValue={['a']} onChange={onChange} />
      </form>,
    );
    await user.type(screen.getByRole('combobox'), 'b{Enter}c');
    onChange.mockClear();
    const form = container.querySelector('form')!;
    form.reset();
    await tick();
    expect(chips()).toEqual(['a']);
    expect(screen.getByRole('combobox')).toHaveValue('');
    expect(onChange).toHaveBeenCalledExactlyOnceWith(['a'], { reason: 'reset' });
    expect(new FormData(form).getAll('tags')).toEqual(['a']);
  });

  it('resets to an empty value without a defaultValue', async () => {
    const { user, container } = setup(
      <form>
        <TagsInput {...base} name="tags" />
      </form>,
    );
    await user.type(screen.getByRole('combobox'), 'b{Enter}');
    container.querySelector('form')!.reset();
    await tick();
    expect(chips()).toEqual([]);
  });

  it('keeps the tags when a listener cancels the reset event, as the browser keeps its fields', async () => {
    const { user, container } = setup(
      <form
        onReset={(e) => {
          e.preventDefault();
        }}
      >
        <TagsInput {...base} name="tags" defaultValue={['a']} />
        <input name="other" defaultValue="x" />
      </form>,
    );
    await user.type(screen.getByRole('combobox'), 'b{Enter}');
    await user.type(screen.getByRole('textbox'), 'y');
    container.querySelector('form')!.reset();
    await tick();
    expect(screen.getByRole('textbox')).toHaveValue('xy');
    expect(chips()).toEqual(['a', 'b']);
  });

  it('in controlled mode it calls onChange with the first defaultValue and lets the owner apply it', async () => {
    const onChange = vi.fn();
    const { container } = setup(
      <form>
        <TagsInput {...base} value={['x', 'y']} onChange={onChange} />
      </form>,
    );
    container.querySelector('form')!.reset();
    await tick();
    expect(onChange).toHaveBeenCalledExactlyOnceWith([], { reason: 'reset' });
    expect(chips()).toEqual(['x', 'y']);
  });
});

describe('required', () => {
  it.each([
    ['en', undefined, 'Add at least one tag.'],
    ['de', de, 'Mindestens einen Tag hinzufügen.'],
    ['ru', ru, 'Добавьте хотя бы один тег.'],
  ] as const)('sets the %s message before any submit attempt', (locale, messages, text) => {
    setup(
      <form>
        <TagsInput {...base} required locale={locale} {...(messages ? { messages } : {})} />
      </form>,
    );
    // Right after mount, so the first validation already shows the catalogue text.
    expect(field().validationMessage).toBe(text);
    expect(field().validity.customError).toBe(true);
    expect(field().form?.checkValidity()).toBe(false);
  });

  it('clears the message with the first tag and sets it again when the last tag is removed', async () => {
    const { user } = setup(
      <form>
        <TagsInput {...base} required messages={{ required: 'Pick one.' }} />
      </form>,
    );
    const form = field().form!;
    expect(field().validationMessage).toBe('Pick one.');
    await user.type(screen.getByRole('combobox'), 'a{Enter}');
    expect(field().validationMessage).toBe('');
    expect(field().validity.valid).toBe(true);
    expect(form.checkValidity()).toBe(true);
    await user.keyboard('{Backspace}{Backspace}');
    expect(chips()).toEqual([]);
    expect(field().validationMessage).toBe('Pick one.');
    expect(form.checkValidity()).toBe(false);
  });

  it('follows the required prop and a changed catalogue', () => {
    const { rerender } = setup(<TagsInput {...base} />);
    expect(field().validity.valid).toBe(true);
    rerender(<TagsInput {...base} required />);
    expect(field().validationMessage).toBe('Add at least one tag.');
    rerender(<TagsInput {...base} required messages={de} />);
    expect(field().validationMessage).toBe('Mindestens einen Tag hinzufügen.');
    // Disabled and read-only fields are not validated, as with native inputs.
    rerender(<TagsInput {...base} required disabled />);
    expect(field().validationMessage).toBe('');
    expect(document.querySelector('[data-ti-validity]')).toBeNull();
  });

  it('blocks requestSubmit and submits once a tag exists', async () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => {
      e.preventDefault();
    });
    const { user, container } = setup(
      <form onSubmit={onSubmit}>
        <TagsInput {...base} name="tags" required />
        <button type="submit">save</button>
      </form>,
    );
    const form = container.querySelector('form')!;
    act(() => {
      form.requestSubmit();
    });
    // jsdom has no validation UI. That the browser focuses the field is in e2e/forms-native.spec.ts.
    expect(onSubmit).not.toHaveBeenCalled();
    await user.type(screen.getByRole('combobox'), 'a{Enter}');
    await user.click(screen.getByRole('button', { name: 'save' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(new FormData(form).getAll('tags')).toEqual(['a']);
  });
});

describe('react-hook-form recipe (docs/how-to/forms.md)', () => {
  interface Values {
    skills: string[];
  }
  function Recipe({ onValid }: { onValid: (v: Values) => void }) {
    const { control, handleSubmit, reset, setValue, formState } = useForm<Values>({
      defaultValues: { skills: ['React'] },
    });
    return (
      <form onSubmit={(e) => void handleSubmit(onValid)(e)}>
        <Controller
          name="skills"
          control={control}
          rules={{ validate: (v) => v.length >= 2 || 'Add at least two skills' }}
          render={({ field, fieldState }) => (
            <TagsInput
              aria-label="Skills"
              name={field.name}
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              invalid={fieldState.invalid}
            />
          )}
        />
        <p role="alert">{formState.errors.skills?.message}</p>
        <output data-flags="">
          {JSON.stringify({
            dirty: formState.isDirty,
            touched: Boolean(formState.touchedFields.skills),
          })}
        </output>
        <button type="submit">save</button>
        <button
          type="button"
          onClick={() => {
            reset();
          }}
        >
          back
        </button>
        <button
          type="button"
          onClick={() => {
            setValue('skills', ['Go', 'Rust'], { shouldDirty: true });
          }}
        >
          preset
        </button>
      </form>
    );
  }
  const flags = () =>
    JSON.parse(document.querySelector('[data-flags]')?.textContent ?? '{}') as {
      dirty: boolean;
      touched: boolean;
    };

  it('validates, focuses the field on error, submits the values and tracks dirty and touched', async () => {
    const onValid = vi.fn();
    const { user } = setup(<Recipe onValid={onValid} />);
    expect(flags()).toEqual({ dirty: false, touched: false });
    await user.click(screen.getByRole('button', { name: 'save' }));
    await screen.findByText('Add at least two skills');
    expect(onValid).not.toHaveBeenCalled();
    // react-hook-form calls field.ref.focus(), which is the handle's focus().
    expect(screen.getByRole('combobox')).toHaveFocus();
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-invalid', 'true');
    await user.type(screen.getByRole('combobox'), 'Vite{Enter}');
    expect(flags().dirty).toBe(true);
    await user.tab();
    expect(flags().touched).toBe(true);
    await user.click(screen.getByRole('button', { name: 'save' }));
    await vi.waitFor(() => {
      expect(onValid).toHaveBeenCalledTimes(1);
    });
    expect(onValid.mock.calls[0]?.[0]).toEqual({ skills: ['React', 'Vite'] });
    // The hidden inputs mirror the controlled value for a native submit or a Server Action.
    expect(new FormData(document.querySelector('form')!).getAll('skills')).toEqual([
      'React',
      'Vite',
    ]);
  });

  it('follows setValue and reset() from the form state', async () => {
    const { user } = setup(<Recipe onValid={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'preset' }));
    expect(chips()).toEqual(['Go', 'Rust']);
    await user.click(screen.getByRole('button', { name: 'back' }));
    expect(chips()).toEqual(['React']);
    expect(flags().dirty).toBe(false);
  });
});

// Form actions are a React 19 API. The suite also runs on React 18, where the recipe is skipped
// and the types know neither the hook nor a function as `action`.
type UseActionState = <S>(
  action: (state: S, data: FormData) => Promise<S>,
  initial: S,
) => [S, (data: FormData) => void, boolean];
const { useActionState } = React as unknown as { useActionState?: UseActionState };

describe('Server Actions recipe (docs/how-to/forms.md)', () => {
  it.skipIf(!useActionState)(
    'passes the tags to a form action as FormData and resets to defaultValue afterwards',
    async () => {
      const received: string[][] = [];
      function save(_previous: string, data: FormData): Promise<string> {
        const skills = data.getAll('skills') as string[];
        received.push(skills);
        return Promise.resolve(`Saved ${String(skills.length)}`);
      }
      function Page() {
        if (!useActionState) throw new Error('needs React 19');
        const [message, action, pending] = useActionState(save, '');
        return (
          // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- needed with the types of React 18
          <form {...({ action } as object)}>
            <TagsInput aria-label="Skills" name="skills" defaultValue={['React']} required />
            <button type="submit" disabled={pending}>
              save
            </button>
            <p data-result="">{message}</p>
          </form>
        );
      }
      const { user, container } = setup(<Page />);
      await user.type(screen.getByRole('combobox'), 'Vite{Enter}draft');
      await user.click(screen.getByRole('button', { name: 'save' }));
      await vi.waitFor(() => {
        expect(container.querySelector('[data-result]')).toHaveTextContent('Saved 2');
      });
      // No draft and no helper field: only the tags, in order.
      expect(received).toEqual([['React', 'Vite']]);
      // React resets an uncontrolled form after its action, and birka follows that reset.
      await tick();
      expect(chips()).toEqual(['React']);
      expect(screen.getByRole('combobox')).toHaveValue('');
    },
  );

  it('server-renders the hidden inputs, so the value submits before hydration', () => {
    const html = renderToString(
      <form>
        <TagsInput {...base} name="skills" form="f" defaultValue={['React', 'Vite']} required />
      </form>,
    );
    const hidden = [...html.matchAll(/<input type="hidden"[^>]*>/g)].map((m) => m[0]);
    expect(hidden).toHaveLength(2);
    expect(hidden[0]).toContain('name="skills"');
    expect(hidden[0]).toContain('value="React"');
    expect(hidden[1]).toContain('value="Vite"');
    expect(hidden[0]).toContain('form="f"');
    expect(html).toContain('aria-required="true"');
  });
});
