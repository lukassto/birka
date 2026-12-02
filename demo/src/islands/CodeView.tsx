import type { ReactNode } from 'react';

/**
 * Colours the JSX the playground prints. The input is always the output of propsToCode, so a few
 * token rules are enough and no highlighter ships to the browser.
 */
const TOKEN = /("[^"]*")|(\{[^}]*\})|(<\/?[A-Z][A-Za-z]*|\/>)|([A-Za-z-]+)(?==)/g;

function tokens(line: string, lineIndex: number): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const match of line.matchAll(TOKEN)) {
    const [text, str, expr, tag, attr] = match;
    const start = match.index;
    if (start > last) out.push(line.slice(last, start));
    const kind = str ? 'string' : expr ? 'expr' : tag ? 'tag' : attr ? 'attr' : 'plain';
    out.push(
      <span key={`${lineIndex}-${start}`} data-token={kind}>
        {text}
      </span>,
    );
    last = start + text.length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

export function CodeView({ code, label }: { code: string; label: string }) {
  return (
    // The block can scroll sideways, so it is focusable for keyboard users.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <pre className="code-view" tabIndex={0} aria-label={label}>
      <code>
        {code.split('\n').map((line, index) => (
          <span key={index} className="code-line">
            {tokens(line, index)}
            {'\n'}
          </span>
        ))}
      </code>
    </pre>
  );
}
