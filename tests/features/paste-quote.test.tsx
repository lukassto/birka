import { screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import { setup } from '../ui/helpers';
import { chipLabels, expectOrder } from './helpers';

const base = { 'aria-label': 'Tags' } as const;
const input = (): HTMLElement => screen.getByRole('combobox');

describe('quoted paste', () => {
  it('keeps "a, b" as one tag when pasteQuote is on', async () => {
    const onChange = vi.fn();
    const { user } = setup(<TagsInput {...base} pasteQuote onChange={onChange} />);
    await user.click(input());
    await user.paste('"a, b", c');
    expectOrder(['a, b', 'c']);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('is off by default: the comma splits as before', async () => {
    const { user } = setup(<TagsInput {...base} />);
    await user.click(input());
    await user.paste('"a, b", c');
    expectOrder(['"a', 'b"', 'c']);
  });

  it('accepts another quote character and delimiters', async () => {
    const { user } = setup(<TagsInput {...base} pasteQuote="'" delimiters={[';', 'Enter']} />);
    await user.click(input());
    await user.paste("'a; b'; c");
    expectOrder(['a; b', 'c']);
  });

  it('unquotes a single quoted value that has no delimiter', async () => {
    const { user } = setup(<TagsInput {...base} pasteQuote />);
    await user.click(input());
    await user.paste('"just one"');
    expectOrder(['just one']);
  });

  it('inserts text that merely contains a quote, as a normal paste would', async () => {
    const { user } = setup(<TagsInput {...base} pasteQuote />);
    await user.click(input());
    await user.paste('5" pipe');
    expectOrder([]);
    expect(input()).toHaveValue('5" pipe');
  });

  it('reads a doubled quote as a quote and keeps multi-line fields together', async () => {
    const { user } = setup(<TagsInput {...base} pasteQuote />);
    await user.click(input());
    await user.paste('"say ""hi""", "two\nlines"\nthird');
    expectOrder(['say "hi"', 'two lines', 'third']);
  });

  it('does not quote-split in insert mode', async () => {
    const { user } = setup(<TagsInput {...base} pasteQuote pasteBehavior="insert" />);
    await user.click(input());
    await user.paste('"a, b"');
    expect(input()).toHaveValue('"a, b"');
  });

  it('prepends a typed draft to the first quoted piece', async () => {
    const { user } = setup(<TagsInput {...base} pasteQuote />);
    await user.type(input(), 'draft');
    await user.paste('"x, y", z');
    expectOrder(['draft', 'x, y', 'z']);
  });

  it('pastes 1000 quoted fields as one batch', async () => {
    const onChange = vi.fn();
    const { user } = setup(
      <TagsInput {...base} pasteQuote maxPasteItems={1000} onChange={onChange} />,
    );
    await user.click(input());
    await user.paste(Array.from({ length: 1000 }, (_, i) => `"n${String(i)}, x"`).join(','));
    expect(chipLabels()).toHaveLength(1000);
    expect(onChange).toHaveBeenCalledTimes(1);
  }, 60_000);

  it('caps at maxPasteItems like an unquoted paste', async () => {
    const onReject = vi.fn();
    const { user } = setup(
      <TagsInput {...base} pasteQuote maxPasteItems={3} onReject={onReject} />,
    );
    await user.click(input());
    await user.paste('"a,1","b,2","c,3","d,4"');
    expectOrder(['a,1', 'b,2', 'c,3']);
    expect(onReject).toHaveBeenCalledWith('d,4', 'max', expect.anything());
  });

  it('handles right-to-left fields and works in StrictMode', async () => {
    const { user } = setup(
      <StrictMode>
        <TagsInput {...base} dir="rtl" pasteQuote />
      </StrictMode>,
    );
    await user.click(input());
    await user.paste('"שלום, עולם", x');
    expectOrder(['שלום, עולם', 'x']);
  });

  it('does not touch typing: a typed quote and comma still split', async () => {
    const { user } = setup(<TagsInput {...base} pasteQuote />);
    await user.type(input(), '"a,b');
    expectOrder(['"a']);
  });
});
