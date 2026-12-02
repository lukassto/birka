# How birka compares

This page compares birka with other ways to build a tags input with autocomplete in React, and says where each is the better choice. Versions, licences, dependencies and peer dependencies were checked on 2026-12-02 with `npm view`, sizes on the same day with Bundlephobia (gzip size of the package entry, without peers). A feature cell that ends with "checked" was checked against the README or the published types of that project. The table states nothing else.

## What is different about birka?

Three camps exist. Small tag inputs often lack a real combobox. Design-system components are complete but heavy and tied to their system. Headless primitives are flexible but need about 50 lines of glue before a basic tag input works. birka aims at the gap: a ready component and the hook it is built from, with the behaviours that most often go wrong (paste, duplicates, limits, forms, IME, stale async results) handled and documented.

## Comparison

| Project | Strong at | Limits to know |
|---|---|---|
| [react-tag-autocomplete](https://github.com/i-like-robots/react-tag-autocomplete) 7.5.1, ISC | 4.9 kB gzip, no dependencies, ARIA combobox and announcements (`ariaAddedText`), custom components (checked). The closest in scope. | Its README lists no paste splitting, tag editing, tag limit or form field name (checked). Last release 2025-08. |
| [react-tagsinput](https://github.com/olahol/react-tagsinput) 3.20.3, MIT | 2.8 kB gzip, no dependencies. `maxTags`, `addOnPaste` with `pasteSplit`, validation (checked). | Does not ship types: they come from `@types/react-tagsinput`. |
| [Tagify](https://github.com/yairEO/tagify) 4.39.0, MIT on npm | One package for vanilla JavaScript, React, Vue and Angular, with its own stylesheet. No dependencies. | 19.9 kB gzip. GitHub does not recognise the licence of the repository. |
| [emblor](https://github.com/JaleelB/emblor) 1.4.8, MIT | Built on Radix, `cmdk` and `tailwind-merge`, so it fits shadcn and Tailwind projects. | The peer dependency is React 18 only. Eight dependencies. 2.0.0 is an alpha. |
| [react-select](https://react-select.com/) 5.10.2, MIT | A select control with a multi-value mode. | 29.8 kB gzip for the entry, nine dependencies, among them emotion. |
| [downshift](https://www.downshift-js.com/) 9.5.0, MIT (`useMultipleSelection` and `useCombobox`) | Headless ARIA combobox hooks with a `stateReducer`. 15.5 kB gzip. | You write the tag input yourself: paste, create, limits and forms are yours. |
| [Mantine TagsInput](https://mantine.dev/core/tags-input/) 9.8.3, MIT | `splitChars`, `maxTags`, `allowDuplicates`, `acceptValueOnBlur`, `withPillsReorder`, hidden form values (checked in the types). | Part of Mantine, so it brings that system. Mantine 9 needs React `^19.2.0`. |
| [Ark UI](https://ark-ui.com/docs/components/tags-input) 5.40.1 and Zag `tags-input` 1.49.0, MIT | `delimiter`, `addOnPaste`, `editable`, `max`, `validate`, `name` and `form`, `blurBehavior` (checked in the types). Headless. | A state machine API, so you assemble the parts. |
| [React Aria Components](https://react-aria.adobe.com/) 1.22.1, Apache-2.0 | Styleable components built on React Aria, with `ComboBox` and `TagGroup`. | Two separate components: a tags input with autocomplete is yours to compose. |
| MUI Autocomplete (`@mui/material` 9.6.0) and Ant Design `Select` in tags mode (`antd` 6.7.2), both MIT | Complete if you already use the design system. | They come with their design system. |

## How big is it?

`pnpm size` measures every entry point with size-limit: minified, gzip, bundled with everything it imports, React excluded. The budgets live in `.size-limit.json`, and a pull request that exceeds one fails.

| Entry | Measured | Budget |
|---|---|---|
| `birka` (styled component) | 18.12 kB | 18.2 kB |
| `birka/headless` | 16.38 kB | 16.4 kB |
| `birka/core` | 9.53 kB | 9.6 kB |
| `birka/reorder` | 2.34 kB | 2.7 kB |
| `birka/history` | 0.85 kB | 1 kB |
| `birka/async-validate` | 2.24 kB | 2.3 kB |
| `birka/virtual` | 3.31 kB | 4.2 kB |
| `birka/groups` | 1.9 kB | 2 kB |
| `birka/portal` | 1.95 kB | 2.5 kB |
| `birka/state-reducer` | 2.23 kB | 2.4 kB |

The stylesheet is a separate file of 3.92 kB gzip, capped at 4,000 bytes by `pnpm pack:check`. The measured values come from a build on 2026-12-02. A feature entry is measured on its own. Why the base has these budgets is in [ADR 0011](../adr/0011-optional-features-and-size-budgets.md). The competitor numbers above come from Bundlephobia, a different tool, and without stylesheets, so compare them only roughly.

## When should I pick something else?

- You already use Mantine, Chakra, MUI or Ant Design: use their component for consistency.
- You need a framework other than React: pick one of the libraries above that supports it.
- You need inline completion or bundled suggestion data: birka filters a list you pass in and sets `aria-autocomplete="list"`, see [accessibility](../reference/accessibility.md).
- You need only a tag list and no suggestions: react-tagsinput or a hand-written list is less to carry.
- You want headless primitives and are willing to compose: React Aria or downshift.

## Where did the ideas come from?

Controlled and uncontrolled value with an imperative handle, delimiters that also split paste, a typed rejection reason, `maxTags` with feedback, form hidden inputs, an `AbortSignal` for async suggestions and data attributes for state come from the libraries above, mainly Ark UI, Mantine, react-tag-autocomplete and downshift. birka took ideas, not code. The implementation follows the WAI-ARIA Authoring Practices and its own tests. See [ADR 0007](../adr/0007-ideas-not-code.md).
