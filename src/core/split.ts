import { PASTE_BREAKS } from './config';
import * as DEFAULTS from './defaults';

export interface SplitOptions {
  delimiters: readonly string[];
  /** When true, newlines and tabs also split (paste mode). */
  breaks?: boolean;
  /** A quote character: `"a, b", c` gives `a, b` and `c`. A doubled quote inside is a literal one. */
  quote?: string | undefined;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Reads a quoted field that starts at `start`. Returns null when it is not closed or not followed by a delimiter. */
function readQuoted(
  text: string,
  start: number,
  quote: string,
  seps: readonly string[],
): { value: string; end: number } | null {
  let value = '';
  let i = start + quote.length;
  while (i < text.length) {
    if (text.startsWith(quote, i)) {
      if (text.startsWith(quote, i + quote.length)) {
        value += quote;
        i += quote.length * 2;
        continue;
      }
      let end = i + quote.length;
      while (text[end] === ' ') end += 1;
      const ok = end >= text.length || seps.some((d) => text.startsWith(d, end));
      return ok ? { value, end } : null;
    }
    value += text[i] ?? '';
    i += 1;
  }
  return null;
}

/** Splits at delimiters, but a piece that starts with `quote` runs to its closing quote. */
function splitQuoted(text: string, seps: readonly string[], quote: string): string[] {
  const pieces: string[] = [];
  let piece = '';
  let i = 0;
  while (i <= text.length) {
    const sep = seps.find((d) => text.startsWith(d, i));
    if (i === text.length || sep !== undefined) {
      pieces.push(piece);
      piece = '';
      i += sep?.length ?? 1;
      continue;
    }
    if (piece.trim() === '' && text.startsWith(quote, i)) {
      const quoted = readQuoted(text, i, quote, seps);
      if (quoted) {
        piece = quoted.value;
        i = quoted.end;
        continue;
      }
    }
    piece += text[i] ?? '';
    i += 1;
  }
  return pieces.map((p) => p.trim()).filter((p) => p !== '');
}

/** Splits text on delimiters, trims every piece and drops empty ones. */
export function splitByDelimiters(text: string, opts: SplitOptions): string[] {
  if (opts.quote !== undefined && opts.quote !== '') {
    const seps = [...opts.delimiters, ...(opts.breaks === true ? PASTE_BREAKS : [])]
      .filter((d) => d !== '')
      .sort((a, b) => b.length - a.length);
    return splitQuoted(text, seps, opts.quote);
  }
  const parts = [...opts.delimiters, ...(opts.breaks === true ? PASTE_BREAKS : [])]
    .filter((d) => d !== '')
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp);
  const pieces = parts.length === 0 ? [text] : text.split(new RegExp(parts.join('|'), 'u'));
  return pieces.map((p) => p.trim()).filter((p) => p !== '');
}

/** Maps the `pasteQuote` option to a quote character, or undefined when quoting is off. */
export function resolveQuote(option: boolean | string | undefined): string | undefined {
  if (typeof option === 'string') return option === '' ? undefined : option;
  return option === true ? DEFAULTS.quoteChar : undefined;
}

/** True when the text contains any of the delimiters. */
export function hasDelimiter(text: string, delimiters: readonly string[]): boolean {
  return delimiters.some((d) => d !== '' && text.includes(d));
}

/**
 * Splits typed text at delimiters but keeps the last, unterminated segment as remainder.
 * Used when a delimiter arrives through `input` events (mobile keyboards) instead of keydown.
 */
export function splitWithRemainder(
  text: string,
  delimiters: readonly string[],
): { complete: string[]; remainder: string } {
  const parts = delimiters
    .filter((d) => d !== '')
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp);
  if (parts.length === 0) return { complete: [], remainder: text };
  const segments = text.split(new RegExp(parts.join('|'), 'u'));
  const remainder = segments.pop() ?? '';
  return { complete: segments.map((s) => s.trim()).filter((s) => s !== ''), remainder };
}
