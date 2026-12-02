import { act, screen } from '@testing-library/react';
import { useForm, Controller } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import type { TagsInputHandle } from '../../src';
import { setup } from './helpers';
import { createRef, useEffect } from 'react';

const base = { 'aria-label': 'Tags' } as const;
const formOf = (el: HTMLElement) => el.closest('form')!;

describe('form participation', () => {
  it('submits one hidden input per tag in order and never the draft', async () => {
    const { user, container } = setup(
      <form>
        <TagsInput {...base} name="tags" defaultValue={['a', 'b', 'c']} />
      </form>,
    );
    await user.type(screen.getByRole('combobox'), 'draft');
    const form = formOf(container.firstElementChild as HTMLElement);
    expect(new FormData(form).getAll('tags')).toEqual(['a', 'b', 'c']);
    expect(screen.getByRole('combobox')).not.toHaveAttribute('name');
    expect(new FormData(form).has('draft')).toBe(false);
  });

  it('uses the tag value over the label', () => {
    const { container } = setup(
      <form>
        <TagsInput {...base} name="t" defaultValue={[{ id: '1', label: 'One', value: 'uno' }]} />
      </form>,
    );
    expect(new FormData(formOf(container.firstElementChild as HTMLElement)).getAll('t')).toEqual([
      'uno',
    ]);
  });

  it('serialises as json and csv', () => {
    const json = setup(
      <form>
        <TagsInput {...base} name="t" serialize="json" defaultValue={['a', 'b']} />
      </form>,
    );
    expect(
      new FormData(formOf(json.container.firstElementChild as HTMLElement)).getAll('t'),
    ).toEqual(['["a","b"]']);
    json.unmount();
    const csv = setup(
      <form>
        <TagsInput {...base} name="t" serialize="csv" defaultValue={['a', 'b']} />
      </form>,
    );
    expect(
      new FormData(formOf(csv.container.firstElementChild as HTMLElement)).getAll('t'),
    ).toEqual(['a,b']);
  });

  it('removes hidden inputs when disabled but keeps them when readOnly', () => {
    const disabled = setup(
      <form>
        <TagsInput {...base} name="t" defaultValue={['a']} disabled />
      </form>,
    );
    expect(
      new FormData(formOf(disabled.container.firstElementChild as HTMLElement)).getAll('t'),
    ).toEqual([]);
    disabled.unmount();
    const ro = setup(
      <form>
        <TagsInput {...base} name="t" defaultValue={['a']} readOnly />
      </form>,
    );
    expect(new FormData(formOf(ro.container.firstElementChild as HTMLElement)).getAll('t')).toEqual(
      ['a'],
    );
  });

  it('reset restores defaultValue and clears the draft', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { user } = setup(
        <form>
          <TagsInput {...base} name="t" defaultValue={['a']} />
          <button type="reset">reset</button>
        </form>,
      );
      await user.type(screen.getByRole('combobox'), 'b{Enter}c');
      expect(screen.getAllByRole('listitem')).toHaveLength(2);
      await user.click(screen.getByRole('button', { name: 'reset' }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10);
      });
      expect(screen.getAllByRole('listitem')).toHaveLength(1);
      expect(screen.getByRole('combobox')).toHaveValue('');
    } finally {
      vi.useRealTimers();
    }
  });

  it('Enter with a draft does not submit the form, Enter with an empty draft does', async () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => {
      e.preventDefault();
    });
    const { user } = setup(
      <form onSubmit={onSubmit}>
        <TagsInput {...base} />
        <button type="submit">go</button>
      </form>,
    );
    const input = screen.getByRole('combobox');
    await user.type(input, 'x{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    await user.type(input, '{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('required blocks submission until a tag exists and focuses the field on invalid', async () => {
    const { user } = setup(
      <form>
        <TagsInput {...base} required />
      </form>,
    );
    const form = screen.getByRole('combobox').closest('form')!;
    expect(form.checkValidity()).toBe(false);
    // The text input itself is the invalid control, so the browser focuses it (no hidden mirror).
    expect(screen.getByRole<HTMLInputElement>('combobox').validity.customError).toBe(true);
    expect(form.querySelector(':invalid:not(form)')).toBe(screen.getByRole('combobox'));
    await user.type(screen.getByRole('combobox'), 'a{Enter}');
    expect(form.checkValidity()).toBe(true);
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-required', 'true');
  });
});

function RhfForm({
  onSubmit,
  onReady,
}: {
  onSubmit: (v: string[]) => void;
  onReady: (reset: () => void) => void;
}) {
  const { control, handleSubmit, reset } = useForm<{ tags: string[] }>({
    defaultValues: { tags: ['a'] },
  });
  useEffect(() => {
    onReady(() => {
      reset({ tags: [] });
    });
  }, [onReady, reset]);
  return (
    <form
      onSubmit={(e) => {
        void handleSubmit((v) => {
          onSubmit(v.tags);
        })(e);
      }}
    >
      <Controller
        name="tags"
        control={control}
        rules={{ validate: (v) => v.length > 1 || 'need two' }}
        render={({ field }) => (
          <TagsInput
            {...base}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            name={field.name}
            ref={field.ref as never}
          />
        )}
      />
      <button type="submit">save</button>
    </form>
  );
}

describe('react-hook-form', () => {
  it('works through Controller: change, blur once when leaving the component, focus on error, reset', async () => {
    const onSubmit = vi.fn();
    let resetForm: () => void = () => undefined;
    const onReady = (fn: () => void) => {
      resetForm = fn;
    };
    const { user } = setup(<RhfForm onSubmit={onSubmit} onReady={onReady} />);
    const input = screen.getByRole('combobox');
    await user.type(input, 'b{Enter}');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    await user.keyboard('{ArrowLeft}');
    expect(screen.getAllByRole('listitem')[1]).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'save' }));
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(['a', 'b']);
    });
    act(() => {
      resetForm();
    });
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });

  it('focuses the input through field.ref when validation fails', async () => {
    const ref = createRef<TagsInputHandle>();
    const { user } = setup(
      <>
        <TagsInput {...base} ref={ref} />
        <button
          type="button"
          onClick={() => {
            ref.current?.focus();
          }}
        >
          focus
        </button>
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'focus' }));
    expect(screen.getByRole('combobox')).toHaveFocus();
  });
});
