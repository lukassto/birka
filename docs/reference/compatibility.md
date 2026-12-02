# Compatibility

This page says what birka is built and tested against, and what stays stable.

| Item | Support |
|---|---|
| React and React DOM | `^18.2.0 \|\| ^19.0.0`, as peer dependencies. Development uses 19. CI runs the tests against 18 in a separate job. |
| Node (build, tests, SSR) | 22 and newer (`engines.node` is `>=22`). CI runs the checks on 22 and 24. Publishing a release is a maintainer task with its own tooling requirement, see [how to release](../how-to/release.md). |
| Module format | ESM only. Node 22.12 and newer can `require()` ESM. |
| TypeScript | Types ship with the package. Development uses TypeScript 6.0. TypeScript 7 is not used until typescript-eslint supports it. |
| Browsers | Chrome and Edge 111, Firefox 113, Safari 16.2 and newer for the default stylesheet. Newer CSS is used where it exists and has a fallback, see [which browsers are supported](#which-browsers-are-supported). The end-to-end tests run in the current Chromium, Firefox and WebKit. |
| `portal` | `portal` (top layer) uses the Popover API: Chrome 114, Firefox 125, Safari 17. Without it the popup moves into a container at the end of the document. A portalled popup is placed by script in every browser, not by CSS anchor positioning. |
| Server rendering | Supported. Nothing touches `window` or `document` during render, ids come from `useId`. A test renders on the server in a Node environment. |
| React Server Components | The component and hooks need a client boundary. Every built file that uses React state or effects keeps the `'use client'` directive, and `pnpm directives` checks it. |
| Runtime dependencies | None. The tarball includes `NOTICE`, `LICENSE`, `README.md` and `CHANGELOG.md`. |

## Which browsers are supported?

The default stylesheet needs `oklch()` and `color-mix()` for every colour. That sets the minimum. Everything newer is an enhancement with a fallback in the stylesheet or in the script.

As a browserslist query, the minimum is:

```text
chrome >= 111, edge >= 111, firefox >= 113, safari >= 16.2, ios_saf >= 16.2
```

Every enhancement in the table below is active from:

```text
chrome >= 131, edge >= 131, firefox >= 152, safari >= 26.2, ios_saf >= 26.2
```

| Feature | Chrome and Edge | Firefox | Safari | Without it |
|---|---|---|---|---|
| `oklch()` and `color-mix()` | 111 | 113 | 16.2 | Required. The default colours, the focus ring and the hover states are written with them, also in the fallback block. For older browsers write your own stylesheet on the [headless hook](api.md). |
| `:focus-within` and `:focus-visible` | 86 | 85 | 15.4 | Always present at the minimum above. They draw the focus ring of the field, the tags and the options. |
| `:has()` | 105 | 121 | 15.4 | Firefox 113 to 120 only: in a windowed list with groups, the spacing above a pinned row is not removed. |
| `light-dark()` | 123 | 120 | 17.5 | The same colours as plain values from an `@supports not` block, light by default and dark with the system preference. A theme forced with `color-scheme` or `data-theme` needs the function. |
| CSS anchor positioning (`anchor-name`, `anchor-scope`, `position-anchor`, `position-try-fallbacks`) | 131 | 147 | 26 | The popup is positioned `absolute` below the field and does not flip above. An ancestor with `overflow` can clip it. The [`portal` prop](api.md#popup-in-a-portal) places the popup by script in every browser, with the flip. |
| Popover API (`popover="manual"`, top layer for `portal`) | 114 | 125 | 17 | The popup moves into a container at the end of the document and is placed by script there. |
| `@starting-style`, `transition-behavior: allow-discrete` and CSS nesting | 120 | 129 | 17.5 | New tags and the popup appear without the short fade and scale transition. Nothing else changes. |
| `field-sizing: content` | 123 | 152 | 26.2 | The input for editing a tag in place keeps the browser's default width and does not follow its text. |
| `scrollbar-color` and `scrollbar-width` | 121 | 64 | 26.2 | The list scrolls with the browser's default scrollbar. |

The scripts are built for ES2022. `ResizeObserver` and `Intl.Segmenter` are used when they exist: without `Intl.Segmenter` the length of a tag is counted in code points instead of graphemes.

How this was checked: the version numbers are the first stable versions in MDN's browser-compat-data 8.1.11 (26 November 2026) for the features that `src/ui/styles.css` and `src/` use. Safari on iOS has the same numbers as Safari, except that the data marks the `popover` attribute as partial on iOS 17.0 to 18.2. Continuous integration runs the end-to-end suite in the current Chromium, Firefox and WebKit builds of Playwright only. The older versions in the table are not part of a test run, so please report a difference as a bug.

## What stays stable?

The exports listed in the [API reference](api.md), the `data-*` attributes and CSS variables in [styling](styling.md), and the keys in [messages](messages.md). Behaviour follows semantic versioning. Before 1.0, minor releases can contain breaking changes, which release-please marks in the changelog.
