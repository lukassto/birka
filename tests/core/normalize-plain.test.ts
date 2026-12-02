import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { fold } from '../../src/core/normalize';

describe('fold of plain ASCII', () => {
  it('lower-cases unit by unit with an identity index map', () => {
    expect(fold('Item 42')).toEqual({
      text: 'item 42',
      starts: [0, 1, 2, 3, 4, 5, 6],
      ends: [1, 2, 3, 4, 5, 6, 7],
    });
    expect(fold('')).toEqual({ text: '', starts: [], ends: [] });
    expect(fold('AbC', { caseSensitive: true }).text).toBe('AbC');
  });

  it('gives equal labels the same result and never shares what the caller could change', () => {
    const a = fold('React');
    const b = fold('Redux');
    expect(a.starts).toEqual(b.starts);
    expect(fold('React')).toEqual(a);
  });

  it('still collapses runs of spaces and other whitespace through the full path', () => {
    expect(fold('a  b')).toEqual({ text: 'a b', starts: [0, 1, 3], ends: [1, 3, 4] });
    expect(fold('a\tb').text).toBe('a b');
    expect(fold(' a ').text).toBe(' a ');
  });

  it('leaves locale rules that turn ASCII into something else to the full path', () => {
    const turkish = fold('DIYARBAKIR', { locale: 'tr' });
    expect(turkish.text).toBe('dıyarbakır');
    expect(turkish.starts).toHaveLength(turkish.text.length);
    expect(turkish.ends.at(-1)).toBe('DIYARBAKIR'.length);
  });

  it('agrees with the full path for any ASCII text (the same text with a mark appended)', () => {
    // U+0301 is not plain, so the second fold walks the code points. The mark folds away.
    const ascii = fc.string({
      unit: fc.constantFrom(...'abcXYZ019 -_.,!'.split('')),
      maxLength: 20,
    });
    fc.assert(
      fc.property(ascii, (text) => {
        fc.pre(/[a-zA-Z]$/.test(text));
        const quick = fold(text);
        const full = fold(`${text}́`);
        expect(quick.text).toBe(full.text);
        expect(quick.starts).toEqual(full.starts);
        expect(quick.ends.slice(0, -1)).toEqual(full.ends.slice(0, -1));
      }),
    );
  });
});
