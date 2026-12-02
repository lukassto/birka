# Compatibility

This page says what birka is built and tested against, and what stays stable.

| Item | Support |
|---|---|
| React and React DOM | `^18.2.0 \|\| ^19.0.0`, as peer dependencies. Development uses 19. CI runs the tests against 18 in a separate job. |
| Node (build, tests, SSR) | 22 and 24, both in the CI matrix. Publishing needs Node 22.14 or newer and npm 11.5.1 or newer. |
| Module format | ESM only. Node 22.12 and newer can `require()` ESM. |
| TypeScript | Types ship with the package. Development uses TypeScript 6.0. TypeScript 7 is not used until typescript-eslint supports it. |
| Browsers | The end-to-end tests target Chromium, Firefox and WebKit. The default stylesheet uses `light-dark()` and, where available, CSS anchor positioning with a fallback. Browsers without `light-dark()` get the same colours as plain values, light or dark by the system preference. |
| `portal` | `portal` (top layer) uses the Popover API: Chrome 114, Firefox 125, Safari 17. Without it the popup moves into a container at the end of the document. A portalled popup is placed by script in every browser, not by CSS anchor positioning. |
| Server rendering | Supported. Nothing touches `window` or `document` during render, ids come from `useId`. A test renders on the server in a Node environment. |
| React Server Components | The component and hooks need a client boundary. Every built file that uses React state or effects keeps the `'use client'` directive, and `pnpm directives` checks it. |
| Runtime dependencies | None. The tarball includes `NOTICE`, `LICENSE`, `README.md` and `CHANGELOG.md`. |

## What stays stable?

The exports listed in the [API reference](api.md), the `data-*` attributes and CSS variables in [styling](styling.md), and the keys in [messages](messages.md). Behaviour follows semantic versioning. Before 1.0, minor releases can contain breaking changes, which release-please marks in the changelog.
