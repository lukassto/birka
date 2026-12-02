/**
 * Theming presets. Each preset is a plain map of birka CSS variables. The demos apply it as
 * inline style and print the same map as CSS, so the snippet is always the truth.
 * light-dark() keeps every preset correct in both colour schemes.
 */
export interface Preset {
  id: string;
  label: string;
  note: string;
  vars: Readonly<Record<string, string>>;
}

export const PRESETS: readonly Preset[] = [
  {
    id: 'default',
    label: 'Site',
    note: 'The theme of this site: a handful of variables set once on :root.',
    vars: {},
  },
  {
    id: 'pill',
    label: 'Pill',
    note: 'Fully rounded field and tags, wider gaps.',
    vars: {
      '--ti-radius': '999px',
      '--ti-gap': '0.5rem',
    },
  },
  {
    id: 'square',
    label: 'Square',
    note: 'Sharp corners and inverted tags.',
    vars: {
      '--ti-radius': '0',
      '--ti-gap': '0.25rem',
      '--ti-border': 'light-dark(#18181b, #e4e4e7)',
      '--ti-chip-bg': 'light-dark(#18181b, #e4e4e7)',
      '--ti-chip-fg': 'light-dark(#fafafa, #18181b)',
    },
  },
  {
    id: 'teal',
    label: 'Teal',
    note: 'A teal accent for focus, tags and the active option.',
    vars: {
      '--ti-focus-ring': 'light-dark(#0f766e, #5eead4)',
      '--ti-border-hover': 'light-dark(#0f766e, #5eead4)',
      '--ti-chip-bg': 'light-dark(#e6f4f1, #123a36)',
      '--ti-chip-fg': 'light-dark(#0b4f49, #c9f3ec)',
      '--ti-option-active-bg': 'light-dark(#e6f4f1, #123a36)',
      '--ti-mark-fg': 'light-dark(#0f766e, #5eead4)',
    },
  },
  {
    id: 'amber',
    label: 'Amber',
    note: 'Warm tags and a highlighted match.',
    vars: {
      '--ti-focus-ring': 'light-dark(#92400e, #fbbf24)',
      '--ti-chip-bg': 'light-dark(#fef3c7, #3b2a0b)',
      '--ti-chip-fg': 'light-dark(#78350f, #fde68a)',
      '--ti-option-active-bg': 'light-dark(#fef3c7, #3b2a0b)',
      '--ti-mark-bg': 'light-dark(#fde68a, #5c4310)',
      '--ti-mark-fg': 'light-dark(#451a03, #fef3c7)',
    },
  },
];

export function presetCss(vars: Readonly<Record<string, string>>): string {
  const entries = Object.entries(vars);
  if (entries.length === 0) return '/* no overrides: the variables set on :root apply */';
  return `.my-tags {\n${entries.map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}`;
}
