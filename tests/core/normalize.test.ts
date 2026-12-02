import { describe, expect, it } from 'vitest';
import { fold, mergeRanges, normalizeKey, toOriginalRange } from '../../src/core/normalize';

const ACUTE = '́';
const BREVE = '̆';

describe('fold index map', () => {
  it('maps every folded character back to its code point', () => {
    const f = fold('Ab');
    expect(f.text).toBe('ab');
    expect(f.starts).toEqual([0, 1]);
    expect(f.ends).toEqual([1, 2]);
  });

  it('collapses runs of whitespace to one space spanning the whole run', () => {
    const f = fold('a  \t b');
    expect(f.text).toBe('a b');
    expect(f.starts).toEqual([0, 1, 5]);
    expect(f.ends).toEqual([1, 5, 6]);
  });

  it('keeps a leading space and a trailing space as one space each', () => {
    expect(fold('  a  ').text).toBe(' a ');
    expect(normalizeKey('  a  ')).toBe('a');
  });

  it('attaches a removed combining mark to the letter before it', () => {
    const f = fold(`e${ACUTE}x`);
    expect(f.text).toBe('ex');
    expect(f.starts).toEqual([0, 2]);
    expect(f.ends).toEqual([2, 3]);
  });

  it('expands characters that fold to several letters over the same source range', () => {
    const f = fold('ßa');
    expect(f.text).toBe('ssa');
    expect(f.starts).toEqual([0, 0, 1]);
    expect(f.ends).toEqual([1, 1, 2]);
  });

  it('keeps surrogate pairs whole', () => {
    const f = fold('\u{1F600}');
    expect(f.starts).toEqual([0, 0]);
    expect(f.ends).toEqual([2, 2]);
  });

  it('is empty for empty input', () => {
    expect(fold('')).toEqual({ text: '', starts: [], ends: [] });
  });
});

describe('fold marks', () => {
  it('drops marks that follow Latin and Greek letters', () => {
    expect(fold(`e${ACUTE}`).text).toBe('e');
    expect(fold('ά').text).toBe('α');
    expect(fold('é').text).toBe('e');
  });

  it('keeps marks that follow Cyrillic letters, so different words stay different', () => {
    expect(fold(`и${BREVE}`).text).toBe(`и${BREVE}`);
    expect(normalizeKey('мой')).not.toBe(normalizeKey('мои'));
  });

  it('keeps a mark that follows whitespace instead of attaching it to the earlier letter', () => {
    expect(fold(`e ${ACUTE}`).text).toBe(`e ${ACUTE}`);
  });

  it('keeps a mark that starts the text', () => {
    expect(fold(`${ACUTE}a`).text).toBe(`${ACUTE}a`);
  });

  it('keeps every mark with ignoreDiacritics false', () => {
    expect(fold(`e${ACUTE}`, { ignoreDiacritics: false }).text).toBe(`e${ACUTE}`);
    expect(fold('é', { ignoreDiacritics: false }).text).toBe('é');
    expect(fold('ß', { ignoreDiacritics: false }).text).toBe('ß');
  });

  it('folds the Greek final sigma to sigma', () => {
    expect(fold('ς').text).toBe('σ');
  });

  it('applies compatibility folding even when diacritics are kept', () => {
    expect(fold('ﬁ', { ignoreDiacritics: false }).text).toBe('fi');
  });
});

describe('fold case', () => {
  it('lowercases by default and keeps case when asked', () => {
    expect(fold('AbC').text).toBe('abc');
    expect(fold('AbC', { caseSensitive: true }).text).toBe('AbC');
  });

  it('still removes diacritics for case sensitive folding', () => {
    expect(fold('É', { caseSensitive: true }).text).toBe('E');
  });
});

describe('normalizeKey', () => {
  it('folds and trims', () => {
    expect(normalizeKey('  Café \n')).toBe('cafe');
    expect(normalizeKey('   ')).toBe('');
  });
});

describe('toOriginalRange', () => {
  it('maps a folded range to the original offsets', () => {
    const f = fold('a  b');
    expect(toOriginalRange(f, 0, 1)).toEqual([0, 1]);
    expect(toOriginalRange(f, 1, 2)).toEqual([1, 3]);
    expect(toOriginalRange(f, 0, 3)).toEqual([0, 4]);
  });

  it('falls back to zero for an out of range position', () => {
    expect(toOriginalRange(fold('a'), 5, 9)).toEqual([0, 0]);
  });
});

describe('mergeRanges', () => {
  it('sorts numerically by start', () => {
    expect(
      mergeRanges([
        [10, 12],
        [2, 3],
        [5, 6],
      ]),
    ).toEqual([
      [2, 3],
      [5, 6],
      [10, 12],
    ]);
  });

  it('merges overlapping and touching ranges but keeps gaps', () => {
    expect(
      mergeRanges([
        [0, 2],
        [2, 4],
        [3, 6],
        [7, 8],
      ]),
    ).toEqual([
      [0, 6],
      [7, 8],
    ]);
  });

  it('does not shrink a range that contains the next one', () => {
    expect(
      mergeRanges([
        [0, 10],
        [2, 3],
      ]),
    ).toEqual([[0, 10]]);
  });

  it('does not change its input and handles an empty list', () => {
    const input: [number, number][] = [
      [3, 4],
      [0, 5],
    ];
    mergeRanges(input);
    expect(input).toEqual([
      [3, 4],
      [0, 5],
    ]);
    expect(mergeRanges([])).toEqual([]);
  });
});
