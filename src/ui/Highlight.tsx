import type { ReactNode } from 'react';
import type { Range } from '../core/types';

/** Renders text with matched ranges wrapped in <mark data-match>. Never the only selection cue. */
export function Highlight({ text, ranges }: { text: string; ranges: readonly Range[] }): ReactNode {
  if (ranges.length === 0) return text;
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const [start, end] of ranges) {
    if (start > cursor) parts.push(text.slice(cursor, start));
    parts.push(
      <mark key={start} data-match="">
        {text.slice(start, end)}
      </mark>,
    );
    cursor = end;
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return <bdi>{parts}</bdi>;
}
