# Spec test list: coverage by tier

Spec section 13 numbering. U = unit (Vitest, no DOM), C = component (jsdom, Testing Library), E = e2e (Playwright, listed in `e2e/COVERAGE.md`).

## Covered here

| Spec | Where |
|---|---|
| 1-11 matching, folding, ranges, emoji | `tests/core/match.test.ts` (case, diacritics, sharp s, Turkish via locale, strategies, fuzzy, ranking, NFKD ranges, surrogate pairs, property test on ranges). Case 2 "e" vs "ё" is covered as Cyrillic diacritic folding (`ёж` to `еж`). |
| 12 10k scan budget | `match.test.ts` (tolerant 500 ms guard) |
| 13-15 split | `tests/core/split-tags.test.ts` (table + fast-check property) |
| 16 quoted pieces | `tests/core/split-quote.test.ts` (quote characters, doubled quotes, unclosed quotes), `tests/features/paste-quote.test.tsx` (`pasteQuote` in the component) |
| 17-19 transform, dedupe, duplicates | `tests/core/pipeline-options.test.ts` |
| 20-21 maxTags bulk, grapheme maxLength | `pipeline-options.test.ts` |
| 22 sync validator | `pipeline-options.test.ts`, `tests/ui/interaction.test.tsx` |
| 23 async validator | `tests/core/validate-async.test.ts`, `tests/core/validate-async-details.test.ts` (pending state, verdict order, cancel, edits), `tests/features/async-validate.test.tsx` (pending chips, abort signal, `validateAsync()`, `commit()`) |
| 24 stable ids | `split-tags.test.ts` |
| 25-36 reducer | `tests/core/reducer.test.ts` (25 via `isOpen`, 26 wrap and skip, 27, 28, 29, 30, 31, 32, 34, 35, 36). 33 is covered at the hook level by the request gate (below). |
| 37-42 keymap | `tests/core/keymap.test.ts` (about 55 table rows, RTL, composing, keyCode 229, Enter guard after compositionend, Tab accept) |
| 43-47 messages | `tests/core/messages.test.ts` (en, de, ru, plurals 1,2,5,11,21,22,25, merge, missing placeholder) |
| 48-49 live region | `interaction.test.tsx` (clear-then-set re-announce, debounced result count), `react/live-region.test.tsx` (new text in one update, no frame needed, repeat after `announceRepeatMs`) |
| 50-58 async | `tests/react/async.test.tsx` (debounce, abort, stale response, AbortError, cache, minQueryLength, unmount, StrictMode one fetch, function identity clears cache). 33 and 52 use the request gate. |
| 59-68 ARIA | `tests/ui/aria.test.tsx` (including axe in closed, open, invalid, disabled; contrast rules are disabled in jsdom) |
| 69-85 interaction | `tests/ui/interaction.test.tsx`: 69, 70, 71, 72, 73, 74 (1000 items smoke), 75, 76, 77, 78, 79, 80, 81, 82, 83, 84 (`forms.test.tsx`), 85 |
| 86-89, 91, 92 forms | `tests/ui/forms.test.tsx` (FormData order, no name on the draft, disabled vs readOnly, reset, react-hook-form Controller, json and csv) |
| SSR | `tests/ui/ssr.test.tsx` (`renderToString` in a node environment, stable output) |
| Directives, packaging | `scripts/check-directives.mjs`, `scripts/pack-check.mjs` |

## Groups, rich content, form integration

| Area | Where |
|---|---|
| Group order, per-group ranking, `maxPerGroup`, fair `maxSuggestions`, counts, create row, rows and sections | `tests/core/groups.test.ts` |
| `role="group"` naming, keys skipping headings, position, counts from the catalog, `renderGroupHeading`, `getGroup`, windowed rows, hook getters, axe | `tests/ui/groups.test.tsx` |
| Option name and description, `renderIcon` in option and tag, `renderSuggestion`, `renderEmpty`, `renderLoading`, tag and suggestion data, markup as text, no HTML sink in `src`, `dir="auto"`, title while cut off, axe | `tests/ui/rich.test.tsx` |
| `form` attribute, `form.reset()`, cancelled reset, controlled reset, `required` message in en, de, ru and its timing, `requestSubmit`, react-hook-form recipe (rules, focus on error, dirty, touched, `setValue`, `reset`), Server Action with `useActionState`, hidden inputs in server HTML | `tests/ui/forms-integration.test.tsx` |
| The page mounted by the browser specs | `tests/ui/fixture.test.tsx` |

## Optional features

| Area | Where |
|---|---|
| Reorder: move targets, nearest tag from geometry, `MOVE_TAG`, edges, right to left | `tests/core/reorder.test.ts`, `tests/core/history-reorder-rows.test.ts` |
| Reorder in the component: Alt+Arrow, pointer drag with threshold, a fast move reported by another tag, Escape, pointercancel, touch and pen, move buttons, hint and shortcuts, StrictMode, axe | `tests/features/reorder.test.tsx` |
| Undo history: steps, limit, redo, reset, outside changes | `tests/core/history.test.ts`, `tests/core/history-reorder-rows.test.ts` |
| Undo in the component: Ctrl or Cmd+Z, redo keys, native undo while typing, controlled value, announcements | `tests/features/history.test.tsx` |
| State reducer: veto, rewritten tags, rebuilt events and announcements, undo steps, draft, list and highlight, error text, hostile return values, property test | `tests/core/state-reducer.test.ts` |
| State reducer in the component: the three recipes of `docs/how-to/state-reducer.md`, StrictMode, controlled value, undo, asynchronous verdicts, missing feature warning | `tests/features/state-reducer.test.tsx` |
| `renderEmpty`, `renderLoading` | `tests/ui/rich.test.tsx` |
| Feature seam: every entry point registers through `features`, texts come with the feature | `tests/core/messages.test.ts`, `tests/features/*.test.tsx` |

## Popup layer: windowed list, portal, recent tags

| Area | Where |
|---|---|
| Row layout, binary search, window range, reveal offset, pinned rows (with properties) | `tests/core/window.test.ts` |
| Placement: below, flip, shift, height limit (with properties) | `tests/core/place.test.ts` |
| Recent options: order, limits, dedupe, selected, groups, function sources | `tests/core/recent.test.ts` |
| `useVirtualList` alone: estimates per kind, size hints, reveal, pinned row, reset, cleanup | `tests/react/virtual-list.test.tsx` |
| `VirtualListbox`: window, set size and position, active descendant after every key, End, Home, PageUp, PageDown, wrap, pinned row, variable heights, scroll correction, groups, reset on query, StrictMode, axe, server render | `tests/ui/virtual.test.tsx` |
| `portal`: container forms, top layer and its fallback, ARIA references, click without blur, focus inside the popup, copied tokens, other-tree warning, scripted position (flip, height limit, follow, containing block), active option scrolling, hydration, StrictMode, axe | `tests/ui/portal.test.tsx` |
| `showOnFocus`, `recent`, `maxRecent`, announcements in en, de, ru, axe | `tests/ui/recent.test.tsx` |
| The page mounted by `e2e/popup-*.spec.ts` | `tests/ui/popup-fixture.test.tsx` |

`tests/ui/layout-mock.ts` gives jsdom a block layout for the popup, the list and its rows. Real layout, the three engines and frame times are in `e2e/popup-*.spec.ts`.

## Documentation and architecture

| Area | Where |
|---|---|
| Public API against `docs/reference/api.md`, `styling.md` and `messages.md`, in both directions: props, callbacks, handle methods, reducer actions, reasons and sources, entry points, hook getters, `--ti-*` variables, `data-*` attributes, message keys | `tests/docs/api-docs.test.ts` |
| Layer rules (`ui` to `react` to `core`), proven with probe files | `tests/architecture/layers.test.ts` |

## Regression tests (review findings)

`tests/regression/`: `core.test.ts` (folding, replace-last, locked removal, paste draft, reject aggregation, delimiter drop, edit id and value, Tab rule, locked keymap), `ui.test.tsx` (readOnly/disabled, paste, `add(tag)`, ids with spaces, clipboard, edit focus, Safari mousedown), `async.test.tsx` (raw query, no stale results, inline source, `suggestionsKey`), `behaviour.test.tsx` (allowCreate on every path, plural and created messages, loading and error announcements, accessible-name warning, type inference, slots), `css.test.ts` (color-scheme, forced-colors, popup box, reduced motion, dev check form). The CSS is checked as text here. Placement in real browsers (below near the top, above near the bottom, ancestor tokens, a forced scheme) is in `e2e/popup.spec.ts`, `e2e/popup-portal.spec.ts`, `e2e/theme.spec.ts` and `e2e/regressions.spec.ts`.

## Covered in real browsers

The spec items that need a browser, and the spec that covers each. All run in Chromium, Firefox and WebKit with `pnpm e2e` unless noted.

| Spec | Where |
|---|---|
| 90 native `required` | `e2e/forms.spec.ts`, `e2e/forms-native.spec.ts` (`checkValidity()` and focus: browsers do not expose the bubble) |
| 93 IME | `e2e/ime.spec.ts` (Japanese, Chinese, Korean event orders in all engines), `e2e/ime-cdp.spec.ts` (real composition through the DevTools protocol, Chromium) |
| 94 mobile keyboard | `e2e/mobile.spec.ts`, `e2e/touch/touch.touch.ts` (`pnpm e2e:touch`, Android behaviour: the layout viewport shrinks) |
| 95 RTL layout | `e2e/rtl.spec.ts`, `e2e/playground/reorder.spec.ts` |
| 96 500 character label | `e2e/keyboard.spec.ts` |
| 97 typing latency in long lists | `e2e/popup-virtual-perf.spec.ts` (50,000 options), `tests/core/options-cost.test.ts`, `tests/core/scan-index.test.ts` and `tests/core/options-index.test.ts` (the list index gives the results of the per-tag path: ranks, ties, diacritics, empty query, lists changed in place, 50,000 and three labels, create row, keys) |
| 99 focus-visible | `e2e/focus.spec.ts`. The ring also shows for mouse focus, by design. |
| 100 dark mode contrast | `e2e/theme.spec.ts`, `e2e/a11y.spec.ts` |
| 101 popup flip | `e2e/popup.spec.ts`, `e2e/popup-portal.spec.ts` |
| 102 screen readers | `e2e/assistive/*.sr.ts` with VoiceOver, NVDA and Orca (`pnpm e2e:assistive`), `e2e/assistive/flows-live-region.spec.ts`, `e2e/a11y-tree.spec.ts` |
| 103 touch scroll and tap | `e2e/touch/touch.touch.ts`, `e2e/touch/reorder.touch.ts`, `e2e/touch/features.touch.ts` |
| 104 real form submit | `e2e/forms.spec.ts`, `e2e/forms-native.spec.ts` |
| Optional features on the real site | `e2e/playground/*.spec.ts`: reorder, history, asynchronous validation, groups and rich options, windowed list, portal, recent tags, quoted paste, state reducer |

Not automated: TalkBack, JAWS and physical touch devices, and the iOS visual viewport that shrinks under the keyboard (Playwright cannot emulate it).

## Research notes (checked 2026-12-02)

1. `aria-controls` while closed: the APG combobox example keeps `aria-controls` on the input in every state and signals the popup state with `aria-expanded` only (https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-autocomplete-list/). Decision: the listbox element is always rendered (`hidden` when closed) so the reference never dangles. `e2e/a11y-tree.spec.ts` and `e2e/popup-portal.spec.ts` assert that it resolves.
2. Safari order of `keydown` Enter and `compositionend`: MDN's compositionend page does not describe the order. The 30 ms guard (`DEFAULTS.imeEnterGuardMs`) plus `isComposing` and keyCode 229 stays. `e2e/ime.spec.ts` plays the Safari order as an event sequence in all three engines. A check with a real Japanese IME in Safari is manual.
3. IME in Playwright: real composition is automated through the Chromium DevTools protocol only (`Input.imeSetComposition`, `e2e/ime-cdp.spec.ts`). Firefox and WebKit get synthesised event sequences.

Platform features: CSS anchor positioning (`anchor-scope`, `anchor()` insets, `position-try-fallbacks: flip-block`) is used behind `@supports` with an absolutely positioned fallback, and `light-dark()` drives dark mode. The Popover API (`popover="manual"`) is used by `birka/portal` for the top layer, with a container fallback. A popup that is placed by script takes no part in anchor positioning: WebKit reports its box one frame late while a try fallback is set (`e2e/playground/portal.spec.ts`). `useEffectEvent` is not used, because React 18 is in the peer range.
