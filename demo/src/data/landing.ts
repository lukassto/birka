import measured from './measured.json';
import { SITE } from '../config/site.ts';

const kB = (bytes: number): string => (bytes / 1000).toFixed(1);

/** Text of the landing page. Numbers come from the size measurement of the packed tarball. */
export const LANDING = {
  headline: ['Type, paste, pick.', 'Tags for React.'],
  lead: 'A tags input with autocomplete, built on the WAI-ARIA combobox pattern. Pasted lists split into tags, async suggestions never show stale results, and a plain form can submit the value.',
  primaryAction: { label: 'Get started', path: '/docs/getting-started/' },
  secondaryAction: { label: 'Open the playground', path: '/playground/' },
} as const;

export const INSTALL = [
  { id: 'npm', command: 'npm install birka' },
  { id: 'pnpm', command: 'pnpm add birka' },
  { id: 'yarn', command: 'yarn add birka' },
  { id: 'bun', command: 'bun add birka' },
] as const;

export const FACTS = [
  {
    value: `${kB(measured.jsGzipBytes + measured.cssGzipBytes)} kB`,
    label: 'Component and stylesheet, minified and gzipped',
  },
  { value: '0', label: 'Runtime dependencies. React is the only peer' },
  { value: '3', label: 'Browser engines in the end-to-end suite' },
  // Asserted by e2e/perf/popup-virtual.perf.ts: with 50,000 options the median frame stays within
  // one 60 Hz frame while scrolling and while holding ArrowDown, in all three engines.
  { value: '50,000', label: 'Options the windowed list scrolls at 60 frames per second in Chromium, Firefox and WebKit' },
] as const;

export const QUICK_START = `import { useState } from 'react';
import { TagsInput } from 'birka';
import 'birka/styles.css';

export function Skills() {
  const [value, setValue] = useState<string[]>([]);
  return (
    <TagsInput
      aria-label="Skills"
      name="skills"
      value={value}
      onChange={setValue}
      suggestions={['React', 'Redux', 'TypeScript', 'Vite']}
      maxTags={5}
    />
  );
}`;

export const FORM_CODE = `<form onSubmit={(event) => {
  event.preventDefault();
  const tags = new FormData(event.currentTarget).getAll('tags');
}}>
  <TagsInput name="tags" label="Topics" required defaultValue={['forms']} />
  <button type="submit">Submit</button>
  <button type="reset">Reset</button>
</form>`;

export const LAYERS = [
  {
    entry: 'birka',
    title: 'Styled component',
    text: 'TagsInput with a small stylesheet you theme through CSS variables.',
    code: "import { TagsInput } from 'birka';",
  },
  {
    entry: 'birka/headless',
    title: 'Headless hook',
    text: 'useTagsInput returns state and prop getters. You write the markup.',
    code: "import { useTagsInput } from 'birka/headless';",
  },
  {
    entry: 'birka/core',
    title: 'Pure core',
    text: 'Matching, ranking, splitting and the reducer as plain functions, without React.',
    code: "import { splitByDelimiters } from 'birka/core';",
  },
] as const;

export const VERIFIED = [
  'axe-core on this site in light and dark: list closed, list open, right to left, read-only and disabled.',
  'The keyboard map in Chromium, Firefox and WebKit: arrows, Enter, Escape, Backspace, Tab and paste.',
  'Focus: picking a suggestion keeps focus in the input, removing a tag returns it there.',
  'Native forms: FormData order, reset, required, and react-hook-form validation.',
  'Server rendering: static HTML with the combobox markup, hydration without warnings.',
  'IME composition in Chromium: Enter and delimiters do not commit while composing.',
] as const;

export const LINKS = {
  accessibility: '/docs/reference/accessibility/',
  keyboard: '/docs/reference/keyboard/',
  forms: '/docs/guides/forms/',
  styling: '/docs/reference/styling/',
  api: '/docs/reference/api/',
  repo: SITE.repoUrl,
} as const;
