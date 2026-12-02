<h1 align="center">
  <a href="https://lukassto.github.io/birka/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/lukassto/birka/main/assets/logo/logo-dark.svg">
      <img src="https://raw.githubusercontent.com/lukassto/birka/main/assets/logo/logo-light.svg" alt="birka" width="210" height="72">
    </picture>
  </a>
</h1>

<p align="center"><b>A tags input with autocomplete for React, built on the WAI-ARIA combobox pattern.</b></p>

<p align="center">
  <a href="https://www.npmjs.com/package/birka"><img alt="npm version" src="https://img.shields.io/npm/v/birka?style=flat-square&labelColor=18181b&color=4f46e5"></a>
  <a href="https://github.com/lukassto/birka/actions/workflows/ci.yml"><img alt="CI status" src="https://img.shields.io/github/actions/workflow/status/lukassto/birka/ci.yml?branch=main&style=flat-square&label=ci&labelColor=18181b&color=4f46e5"></a>
  <a href="https://bundlejs.com/?q=birka"><img alt="Size, minified and gzipped" src="https://img.shields.io/bundlejs/size/birka?style=flat-square&label=min%2Bgzip&labelColor=18181b&color=4f46e5"></a>
  <a href="https://arethetypeswrong.github.io/?p=birka"><img alt="TypeScript types included" src="https://img.shields.io/npm/types/birka?style=flat-square&labelColor=18181b&color=4f46e5"></a>
  <a href="https://github.com/lukassto/birka/blob/main/LICENSE"><img alt="License: Apache-2.0" src="https://img.shields.io/npm/l/birka?style=flat-square&labelColor=18181b&color=4f46e5"></a>
</p>

<p align="center">
  <a href="https://lukassto.github.io/birka/"><b>Live demo</b></a> ·
  <a href="https://lukassto.github.io/birka/docs/">Docs</a> ·
  <a href="https://lukassto.github.io/birka/playground/">Playground</a> ·
  <a href="https://lukassto.github.io/birka/docs/reference/api/">API</a>
</p>

<p align="center">
  <a href="https://lukassto.github.io/birka/">
    <picture>
      <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/lukassto/birka/main/assets/demo-dark.png">
      <source media="(prefers-reduced-motion: reduce)" srcset="https://raw.githubusercontent.com/lukassto/birka/main/assets/demo-light.png">
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/lukassto/birka/main/assets/demo-dark.webp">
      <img src="https://raw.githubusercontent.com/lukassto/birka/main/assets/demo-light.webp" alt="Typing re, picking Redux with the arrow keys, pasting a list that becomes three tags, removing tags with Backspace" width="720">
    </picture>
  </a>
</p>

## Install

```sh
npm install birka
pnpm add birka
yarn add birka
bun add birka
```

React 18.2 or newer and React DOM are peer dependencies. birka ships as ESM with its TypeScript types and has no runtime dependencies.

## Quick start

```tsx
import { useState } from 'react';
import { TagsInput } from 'birka';
import 'birka/styles.css';

export function Skills() {
  const [value, setValue] = useState<string[]>([]);
  return (
    <TagsInput
      label="Skills"
      name="skills"
      value={value}
      onChange={setValue}
      suggestions={['React', 'Redux', 'TypeScript', 'Vite']}
    />
  );
}
```

Strings are enough to start. Pass objects with a `label` and an optional `id`, `value`, `description` and `data` when a tag carries more than text. The [tutorial](https://lukassto.github.io/birka/docs/getting-started/) goes from an empty field to a form value in six steps.

## Why birka

- **A pasted list becomes tags.** Paste `React, Vite, Vitest` or a column copied from a spreadsheet and every item is its own tag. Text is split on commas, newlines and tabs, and the result is announced once, for example "3 tags added, 2 skipped."
- **Async suggestions show no stale results.** Pass an async function as `suggestions`. birka debounces the calls, aborts the previous request through an `AbortSignal`, and shows results only for the query they belong to.
- **A plain form submits the value.** With `name` set, every tag is a hidden input, so `new FormData(form).getAll('skills')` returns the tags in order. `required` and the reset button work as they do on a native input.
- **It is a combobox, with the keyboard to match.** The input has the WAI-ARIA combobox role with a listbox. Arrow keys move through suggestions and tags, Backspace selects the last tag before it removes it, and every change is announced to screen readers.

## Three layers

| Import           | What you get                                                                 |
| ---------------- | ---------------------------------------------------------------------------- |
| `birka`          | `TagsInput`, the styled component, and `birka/styles.css` to theme it         |
| `birka/headless` | `useTagsInput`, a hook that returns state and prop getters for your own markup |
| `birka/core`     | Matching, splitting and the state reducer in plain TypeScript, without React  |

## Theming

The stylesheet reads CSS variables, so a theme is a few lines. Light and dark follow the `color-scheme` of the page.

```css
.skills {
  --ti-radius: 12px;
  --ti-chip-bg: #eef0ff;
  --ti-focus-ring: #4f46e5;
}
```

All variables and data attributes are in the [styling reference](https://lukassto.github.io/birka/docs/reference/styling/).

## Documentation

- [Getting started](https://lukassto.github.io/birka/docs/getting-started/): the tutorial.
- [Forms](https://lukassto.github.io/birka/docs/guides/forms/): native forms, react-hook-form and Server Actions.
- [Async suggestions](https://lukassto.github.io/birka/docs/guides/async-suggestions/): loading from a server, caching and errors.
- [Paste and delimiters](https://lukassto.github.io/birka/docs/guides/paste-and-delimiters/): which keys and characters create a tag.
- [Validation and limits](https://lukassto.github.io/birka/docs/guides/validation-and-limits/): limits, rules and what happens to a rejected tag.
- [Next.js and server rendering](https://lukassto.github.io/birka/docs/guides/nextjs-and-ssr/): the client boundary and rendering on the server.
- [API](https://lukassto.github.io/birka/docs/reference/api/), [keyboard](https://lukassto.github.io/birka/docs/reference/keyboard/) and [accessibility](https://lukassto.github.io/birka/docs/reference/accessibility/) reference.
- [Recipes](https://lukassto.github.io/birka/docs/recipes/): working examples to copy.

birka is the successor of [react-autocomplete-tags-input](https://github.com/lukassto/react-autocomplete-tags-input), see the [migration guide](https://lukassto.github.io/birka/docs/guides/migrate-from-2021/).

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](https://github.com/lukassto/birka/blob/main/CONTRIBUTING.md) for the setup and the commit format, and report vulnerabilities through the [security policy](https://github.com/lukassto/birka/blob/main/SECURITY.md).

## License

[Apache-2.0](https://github.com/lukassto/birka/blob/main/LICENSE)
