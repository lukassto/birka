/**
 * Key names per platform. One table for the whole site: the Astro and React keycap components and
 * the docs sync all render from it. Both variants are always in the markup, CSS shows the one that
 * matches `data-platform` on <html>, which an inline script sets before the first paint.
 */
export interface KeyFace {
  /** What is printed on the keycap. */
  text: string;
  /** Spoken name when the keycap shows a symbol. */
  label?: string;
}

export interface KeySpec {
  mac: KeyFace;
  other: KeyFace;
}

const same = (text: string, label?: string): KeySpec => {
  const face: KeyFace = label ? { text, label } : { text };
  return { mac: face, other: face };
};

/** `Mod` is the platform command key: Command on Apple systems, Control elsewhere. */
export const KEYS: Readonly<Record<string, KeySpec>> = {
  Mod: { mac: { text: '⌘', label: 'Command' }, other: { text: 'Ctrl' } },
  Ctrl: { mac: { text: '⌃', label: 'Control' }, other: { text: 'Ctrl' } },
  Alt: { mac: { text: '⌥', label: 'Option' }, other: { text: 'Alt' } },
  Shift: { mac: { text: '⇧', label: 'Shift' }, other: { text: 'Shift' } },
  Enter: { mac: { text: '↵', label: 'Return' }, other: { text: 'Enter' } },
  Backspace: { mac: { text: '⌫', label: 'Delete' }, other: { text: 'Backspace' } },
  Delete: { mac: { text: '⌦', label: 'Forward Delete' }, other: { text: 'Del', label: 'Delete' } },
  Escape: same('Esc', 'Escape'),
  Tab: same('Tab'),
  Space: same('Space'),
  ArrowUp: same('↑', 'Arrow Up'),
  ArrowDown: same('↓', 'Arrow Down'),
  ArrowLeft: same('←', 'Arrow Left'),
  ArrowRight: same('→', 'Arrow Right'),
  Home: same('Home'),
  End: same('End'),
  PageUp: same('PgUp', 'Page Up'),
  PageDown: same('PgDn', 'Page Down'),
  F2: same('F2'),
};

/** Unknown names are literal keys, for example a letter or a comma. */
export function keySpec(name: string): KeySpec {
  return KEYS[name] ?? same(name);
}

const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function faceHtml(face: KeyFace, variant: string): string {
  const cls = variant ? ` class="${variant}"` : '';
  if (!face.label) return `<span${cls}>${escapeHtml(face.text)}</span>`;
  return `<span${cls}><span aria-hidden="true">${escapeHtml(face.text)}</span><span class="sr-only">${escapeHtml(face.label)}</span></span>`;
}

/** One keycap as an HTML string. */
export function keyHtml(name: string): string {
  const spec = keySpec(name);
  const identical = spec.mac === spec.other;
  const inner = identical ? faceHtml(spec.mac, '') : faceHtml(spec.mac, 'k-mac') + faceHtml(spec.other, 'k-other');
  return `<kbd class="kbd">${inner}</kbd>`;
}

/** Keys pressed together. Apple platforms set them side by side, others join them with a plus. */
export function shortcutHtml(keys: readonly string[]): string {
  const plus = '<span class="k-other k-plus" aria-hidden="true">+</span>';
  return `<span class="shortcut">${keys.map(keyHtml).join(plus)}</span>`;
}
