import type { ReactNode } from 'react';

/** Decorative glyphs of the tag buttons. The button carries the name, so they are hidden. */
function Glyph({ d }: { d: string }): ReactNode {
  return (
    <svg
      aria-hidden="true"
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

export const CrossIcon = (): ReactNode => <Glyph d="M3 3l6 6M9 3l-6 6" />;

/** Points to the start of the line. The stylesheet mirrors it in right-to-left text. */
export const EarlierIcon = (): ReactNode => <Glyph d="M7.5 2.5 4 6l3.5 3.5" />;

export const LaterIcon = (): ReactNode => <Glyph d="M4.5 2.5 8 6 4.5 9.5" />;
