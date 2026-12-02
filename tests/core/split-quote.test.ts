import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { resolveQuote, splitByDelimiters } from '../../src/core/split';

const split = (text: string, over: Partial<Parameters<typeof splitByDelimiters>[1]> = {}) =>
  splitByDelimiters(text, { delimiters: [','], breaks: true, quote: '"', ...over });

describe('quoted splitting', () => {
  it('keeps a delimiter inside quotes', () => {
    expect(split('"a, b", c')).toEqual(['a, b', 'c']);
    expect(split('x, "a, b"')).toEqual(['x', 'a, b']);
    expect(split('"a, b"')).toEqual(['a, b']);
  });

  it('reads a doubled quote as a literal quote', () => {
    expect(split('"say ""hi""", next')).toEqual(['say "hi"', 'next']);
  });

  it('keeps newlines and tabs inside quotes, and splits at those outside', () => {
    expect(split('"line1\nline2"\nother\tthird')).toEqual(['line1\nline2', 'other', 'third']);
  });

  it('ignores whitespace around the quotes', () => {
    expect(split('  "a, b"  ,  c  ')).toEqual(['a, b', 'c']);
  });

  it('treats an unterminated quote as plain text', () => {
    expect(split('"a, b')).toEqual(['"a', 'b']);
    expect(split('"abc')).toEqual(['"abc']);
  });

  it('treats a quote that is not at the start of a piece as plain text', () => {
    expect(split('5" pipe, 6" pipe')).toEqual(['5" pipe', '6" pipe']);
  });

  it('treats text after the closing quote as plain text', () => {
    expect(split('"a"b, c')).toEqual(['"a"b', 'c']);
  });

  it('drops empty quoted pieces', () => {
    expect(split('"", a, "  "')).toEqual(['a']);
  });

  it('works with other quote characters, multi-character delimiters and without breaks', () => {
    expect(split("'a, b'; c", { quote: "'", delimiters: [';', ','] })).toEqual(['a, b', 'c']);
    expect(split('"a || b" || c', { delimiters: ['||'] })).toEqual(['a || b', 'c']);
    expect(split('"a\nb"', { breaks: false })).toEqual(['a\nb']);
  });

  it('is the old behaviour when quoting is off', () => {
    expect(splitByDelimiters('"a, b", c', { delimiters: [','] })).toEqual(['"a', 'b"', 'c']);
    expect(split('"a, b", c', { quote: '' })).toEqual(['"a', 'b"', 'c']);
    expect(split('"a, b", c', { quote: undefined })).toEqual(['"a', 'b"', 'c']);
  });

  it('copes with right-to-left and combining text', () => {
    expect(split('"שלום, עולם", x')).toEqual(['שלום, עולם', 'x']);
    expect(split('"é, a"')).toEqual(['é, a']);
  });

  it('splits 1000 CSV fields quickly and exactly', () => {
    const fields = Array.from({ length: 1000 }, (_, i) => `item ${String(i)}, part`);
    const line = fields.map((f) => `"${f}"`).join(', ');
    const started = performance.now();
    expect(split(line)).toEqual(fields);
    expect(performance.now() - started).toBeLessThan(500);
  });

  it('does not blow up on 5000 stray quotes', () => {
    const started = performance.now();
    expect(split('" '.repeat(5000)).length).toBeGreaterThan(0);
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it('round trips any CSV-escaped list', () => {
    const escape = (s: string) => `"${s.replaceAll('"', '""')}"`;
    fc.assert(
      fc.property(
        fc.array(
          fc.string({ minLength: 1 }).filter((s) => s.trim() === s && s !== ''),
          { minLength: 1, maxLength: 15 },
        ),
        (items) => {
          expect(split(items.map(escape).join(','))).toEqual(items);
        },
      ),
    );
  });
});

describe('resolveQuote', () => {
  it('maps the option to a character', () => {
    expect(resolveQuote(true)).toBe('"');
    expect(resolveQuote("'")).toBe("'");
    expect(resolveQuote('')).toBeUndefined();
    expect(resolveQuote(false)).toBeUndefined();
    expect(resolveQuote(undefined)).toBeUndefined();
  });
});
