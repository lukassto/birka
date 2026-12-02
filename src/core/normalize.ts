export interface FoldOptions {
  caseSensitive?: boolean;
  ignoreDiacritics?: boolean;
  locale?: string | undefined;
}

/** Folded text plus a map from folded UTF-16 index back to the original string. */
export interface Folded {
  text: string;
  /** starts[i] is the original start offset of the code point that produced folded char i. */
  starts: readonly number[];
  /** ends[i] is the original end offset (exclusive) of that code point. */
  ends: readonly number[];
}

const MARK = /^\p{M}+$/u;
const COMBINING_MARKS = /\p{M}/gu;
const WHITESPACE = /\s/u;
/** Scripts whose diacritics are optional in everyday writing, so folding them is a search aid. */
const FOLDABLE_BASE = /^[\p{Script=Latin}\p{Script=Greek}]/u;

interface Folded1 {
  text: string;
  /** Whether combining marks that follow may be dropped. */
  stripsMarks: boolean;
}

/**
 * Folds one code point. Diacritics are removed only on Latin and Greek letters. Cyrillic (й, ё),
 * kana (が), Hangul and Indic scripts keep their marks, because there they distinguish words
 * (мой and мои, か and が are different).
 */
function foldCodePoint(cp: string, opts: FoldOptions, previousStrips: boolean): Folded1 {
  const lower = opts.caseSensitive === true ? cp : cp.toLocaleLowerCase(opts.locale);
  if (MARK.test(lower)) {
    return previousStrips && opts.ignoreDiacritics !== false
      ? { text: '', stripsMarks: true }
      : { text: lower, stripsMarks: false };
  }
  if (opts.ignoreDiacritics === false) return { text: lower.normalize('NFKC'), stripsMarks: false };
  const decomposed = lower.normalize('NFKD');
  const strips = FOLDABLE_BASE.test(decomposed);
  const folded = strips ? decomposed.replace(COMBINING_MARKS, '') : lower.normalize('NFKC');
  // German sharp s folds to "ss" and the Greek final sigma to sigma, for matching only.
  return { text: folded.replaceAll('ß', 'ss').replaceAll('ς', 'σ'), stripsMarks: strips };
}

/** Printable ASCII with single spaces only: nothing to decompose, strip or collapse. */
const ASCII = /^[\x20-\x7e]*$/;
const isPlain = (text: string): boolean => ASCII.test(text) && !text.includes('  ');

/**
 * The common case, without walking the code points: plain ASCII folds to its lower case, one
 * unit per unit. Long suggestion lists are folded once per label, so this path decides how long
 * the first keystroke takes.
 */
function foldPlain(input: string, opts: FoldOptions): Folded | null {
  if (!isPlain(input)) return null;
  const text = opts.caseSensitive === true ? input : input.toLocaleLowerCase(opts.locale);
  // Some locales lower-case ASCII to something longer or non-ASCII: leave those to the full path.
  if (text.length !== input.length || !isPlain(text)) return null;
  return { text, ...identity(text.length) };
}

const IDENTITY = new Map<number, Pick<Folded, 'starts' | 'ends'>>();

/** The index map of a text that folds unit by unit. Shared per length, and never written to. */
function identity(length: number): Pick<Folded, 'starts' | 'ends'> {
  let map = IDENTITY.get(length);
  if (!map) {
    const starts = Array.from({ length }, (_, i) => i);
    map = { starts, ends: starts.map((i) => i + 1) };
    IDENTITY.set(length, map);
  }
  return map;
}

/** Folds case, diacritics and whitespace, keeping an index map for highlighting. */
export function fold(input: string, opts: FoldOptions = {}): Folded {
  const quick = foldPlain(input, opts);
  if (quick) return quick;
  let text = '';
  const starts: number[] = [];
  const ends: number[] = [];
  let offset = 0;
  let strips = false;
  for (const cp of input) {
    const end = offset + cp.length;
    if (WHITESPACE.test(cp)) {
      strips = false;
      const last = ends.length - 1;
      if (text.endsWith(' ')) {
        ends[last] = end;
      } else {
        text += ' ';
        starts.push(offset);
        ends.push(end);
      }
    } else {
      const result = foldCodePoint(cp, opts, strips);
      const folded = result.text;
      strips = result.stripsMarks;
      // Combining marks fold to nothing: attach them to the previous letter so ranges keep graphemes whole.
      if (folded === '' && ends.length > 0) ends[ends.length - 1] = end;
      starts.push(...new Array<number>(folded.length).fill(offset));
      ends.push(...new Array<number>(folded.length).fill(end));
      text += folded;
    }
    offset = end;
  }
  return { text, starts, ends };
}

/** Convenience: folded text only, trimmed. Used for keys and exact comparisons. */
export function normalizeKey(input: string, opts: FoldOptions = {}): string {
  return fold(input, opts).text.trim();
}

/** Maps a half-open range of folded text back to the original string. */
export function toOriginalRange(folded: Folded, start: number, end: number): [number, number] {
  return [folded.starts[start] ?? 0, folded.ends[end - 1] ?? 0];
}

/** Merges overlapping or touching ranges and sorts them. */
export function mergeRanges(ranges: readonly (readonly [number, number])[]): [number, number][] {
  const sorted = ranges.map((r): [number, number] => [r[0], r[1]]).sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const range of sorted) {
    const last = merged.at(-1);
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push(range);
  }
  return merged;
}
