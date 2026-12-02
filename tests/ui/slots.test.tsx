import { renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import { useTagsInput } from '../../src/headless';
import { FRUITS, setup } from './helpers';

describe('slots and render props', () => {
  it('renders a visible label, class names and highlighted matches with descriptions', async () => {
    const { user, container } = setup(
      <TagsInput
        label="Fruit"
        suggestions={[{ id: 'a', label: 'Apple', description: 'A red one' }, ...FRUITS.slice(1)]}
        className="mine"
        classNames={{ field: 'f', tag: 't', option: 'o' }}
        defaultValue={['x']}
      />,
    );
    expect(screen.getByRole('combobox', { name: 'Fruit' })).toBeInTheDocument();
    expect(container.querySelector('.mine .f .t')).not.toBeNull();
    await user.type(screen.getByRole('combobox'), 'app');
    expect(container.querySelector('mark[data-match]')?.textContent).toBe('App');
    expect(screen.getByText('A red one')).toBeInTheDocument();
    expect(container.querySelector('.o')).not.toBeNull();
  });

  it('supports renderTag and renderSuggestion with prop getters', async () => {
    const { user } = setup(
      <TagsInput
        aria-label="x"
        suggestions={FRUITS}
        defaultValue={['kept']}
        renderTag={(tag, ctx) => (
          <li {...ctx.props} data-custom="">
            {tag.label}
            <button type="button" onClick={ctx.remove}>
              drop
            </button>
          </li>
        )}
        renderSuggestion={(_option, ctx) => (
          <b data-testid="opt">
            {ctx.active ? '> ' : ''}
            {ctx.highlight}
          </b>
        )}
      />,
    );
    await user.type(screen.getByRole('combobox'), 'ban{ArrowDown}');
    expect(screen.getAllByTestId('opt')[0]?.textContent).toContain('> ');
    await user.click(screen.getByRole('button', { name: 'drop' }));
    expect(screen.queryByText('kept')).toBeNull();
  });

  it('warns once in development when value switches between controlled and uncontrolled', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { rerender } = setup(<TagsInput aria-label="x" defaultValue={['a']} />);
    rerender(<TagsInput aria-label="x" value={['a']} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('controlled and uncontrolled'));
  });
});

describe('useTagsInput headless', () => {
  it('returns prop getters and state without any styling', () => {
    const { result } = renderHook(() => useTagsInput({ defaultValue: ['a'], name: 'n' }));
    expect(result.current.state.tags.map((t) => t.label)).toEqual(['a']);
    expect(result.current.getInputProps().role).toBe('combobox');
    expect(result.current.getListboxProps().role).toBe('listbox');
    expect(result.current.hiddenInputs).toEqual([{ name: 'n', value: 'a', form: undefined }]);
    expect(result.current.getStatusProps().role).toBe('status');
    expect(result.current.getLabelProps().htmlFor).toBe(result.current.ids.input);
  });
});
