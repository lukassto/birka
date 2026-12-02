import { describe, expect, it } from 'vitest';
import { DEFAULTS, PASTE_BREAKS } from '../../src/core/config';
import {
  hasDelimiter,
  resolveQuote,
  splitByDelimiters,
  splitWithRemainder,
} from '../../src/core/split';

describe('splitByDelimiters', () => {
  it('prefers the longest delimiter at a position', () => {
    expect(splitByDelimiters('a; b;c', { delimiters: [';', '; '] })).toEqual(['a', 'b', 'c']);
    expect(splitByDelimiters('a<>b>c', { delimiters: ['>', '<>'] })).toEqual(['a', 'b', 'c']);
  });

  it('ignores empty delimiters instead of splitting between characters', () => {
    expect(splitByDelimiters('abc', { delimiters: [''] })).toEqual(['abc']);
    expect(splitByDelimiters('a,b', { delimiters: ['', ','] })).toEqual(['a', 'b']);
  });

  it('treats delimiters literally, not as patterns', () => {
    expect(splitByDelimiters('a.b', { delimiters: ['.'] })).toEqual(['a', 'b']);
    expect(splitByDelimiters('axb', { delimiters: ['.'] })).toEqual(['axb']);
    expect(splitByDelimiters('a|b', { delimiters: ['|'] })).toEqual(['a', 'b']);
    expect(splitByDelimiters('a$b', { delimiters: ['$'] })).toEqual(['a', 'b']);
  });

  it('splits on every paste break only when breaks is set', () => {
    for (const br of PASTE_BREAKS) {
      expect(splitByDelimiters(`a${br}b`, { delimiters: [','], breaks: true })).toEqual(['a', 'b']);
      expect(splitByDelimiters(`a${br}b`, { delimiters: [','] })).toEqual([`a${br}b`.trim()]);
    }
  });

  it('treats a CRLF as one break, not as two', () => {
    expect(splitByDelimiters('a\r\nb', { delimiters: [], breaks: true })).toEqual(['a', 'b']);
    expect(splitByDelimiters('a\r\n\r\nb', { delimiters: [], breaks: true })).toEqual(['a', 'b']);
  });

  it('still splits on breaks when no delimiter is configured', () => {
    expect(splitByDelimiters('a\nb', { delimiters: [], breaks: true })).toEqual(['a', 'b']);
  });

  it('returns the trimmed text for no delimiters and no breaks, and nothing for blank text', () => {
    expect(splitByDelimiters('  a b  ', { delimiters: [] })).toEqual(['a b']);
    expect(splitByDelimiters('   ', { delimiters: [] })).toEqual([]);
    expect(splitByDelimiters('', { delimiters: [','] })).toEqual([]);
  });

  it('keeps inner spaces and splits only at delimiters', () => {
    expect(splitByDelimiters('new york, los angeles', { delimiters: [','] })).toEqual([
      'new york',
      'los angeles',
    ]);
  });

  it('does not split on a quote when quoting is off', () => {
    expect(splitByDelimiters('"a, b", c', { delimiters: [','] })).toEqual(['"a', 'b"', 'c']);
    expect(splitByDelimiters('"a, b", c', { delimiters: [','], quote: '' })).toEqual([
      '"a',
      'b"',
      'c',
    ]);
  });

  it('applies breaks and the longest-delimiter rule in quote mode too', () => {
    expect(splitByDelimiters('"a\nb"\nc', { delimiters: [','], breaks: true, quote: '"' })).toEqual(
      ['a\nb', 'c'],
    );
    expect(splitByDelimiters('a;; b; c', { delimiters: [';', ';;'], quote: '"' })).toEqual([
      'a',
      'b',
      'c',
    ]);
    expect(splitByDelimiters('a,b', { delimiters: ['', ','], quote: '"' })).toEqual(['a', 'b']);
  });
});

describe('hasDelimiter', () => {
  it('is true only when one of the delimiters occurs', () => {
    expect(hasDelimiter('a,b', [';', ','])).toBe(true);
    expect(hasDelimiter('a b', [';', ','])).toBe(false);
    expect(hasDelimiter('', [','])).toBe(false);
  });

  it('never counts an empty delimiter', () => {
    expect(hasDelimiter('abc', [''])).toBe(false);
    expect(hasDelimiter('', [''])).toBe(false);
    expect(hasDelimiter('abc', ['', 'b'])).toBe(true);
  });

  it('is false for no delimiters', () => {
    expect(hasDelimiter('a,b', [])).toBe(false);
  });
});

describe('splitWithRemainder', () => {
  it('splits at the longest delimiter first', () => {
    expect(splitWithRemainder('a; b;c', [';', '; '])).toEqual({
      complete: ['a', 'b'],
      remainder: 'c',
    });
  });

  it('treats delimiters literally', () => {
    expect(splitWithRemainder('a.b.c', ['.'])).toEqual({ complete: ['a', 'b'], remainder: 'c' });
    expect(splitWithRemainder('a|b|', ['|'])).toEqual({ complete: ['a', 'b'], remainder: '' });
  });

  it('ignores empty delimiters', () => {
    expect(splitWithRemainder('abc', [''])).toEqual({ complete: [], remainder: 'abc' });
    expect(splitWithRemainder('a,b', ['', ','])).toEqual({ complete: ['a'], remainder: 'b' });
  });

  it('trims complete pieces, drops blank ones and keeps the remainder verbatim', () => {
    expect(splitWithRemainder(' a ,  , b , c ', [','])).toEqual({
      complete: ['a', 'b'],
      remainder: ' c ',
    });
  });

  it('returns an empty remainder when the text ends with a delimiter', () => {
    expect(splitWithRemainder(',', [','])).toEqual({ complete: [], remainder: '' });
    expect(splitWithRemainder('', [','])).toEqual({ complete: [], remainder: '' });
  });

  it('does not split on paste breaks', () => {
    expect(splitWithRemainder('a\nb', [','])).toEqual({ complete: [], remainder: 'a\nb' });
  });
});

describe('resolveQuote', () => {
  it('turns true into the default quote character and keeps custom ones', () => {
    expect(resolveQuote(true)).toBe(DEFAULTS.quoteChar);
    expect(resolveQuote("'")).toBe("'");
    expect(resolveQuote('``')).toBe('``');
  });

  it('is undefined when quoting is off', () => {
    expect(resolveQuote(false)).toBeUndefined();
    expect(resolveQuote(undefined)).toBeUndefined();
    expect(resolveQuote('')).toBeUndefined();
  });
});
