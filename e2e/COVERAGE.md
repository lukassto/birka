# E2E coverage

Run: `pnpm demo:build` once, then `pnpm e2e` (chromium, firefox, webkit, one attempt each, no retries). The suite runs against the prerendered demo, which consumes the packed tarball of the library, so it tests what users install.

Spec numbers refer to the test plan (`research/spec.md`, section 13). "Section" means the edge-case sections of the spec.

| File | Test | Spec case |
|---|---|---|
| `keyboard.spec.ts` | Typing opens suggestions, ArrowDown plus Enter adds the option | 69 |
| `keyboard.spec.ts` | Enter and comma create tags from free text | 71, 72 |
| `keyboard.spec.ts` | Escape closes the popup first, clears the draft second | 82 |
| `keyboard.spec.ts` | Backspace on empty draft selects, second press removes | 28, 79 |
| `keyboard.spec.ts` | Backspace with draft text only deletes characters | 29 |
| `keyboard.spec.ts` | ArrowLeft at caret 0 goes to the last chip, Delete removes it | 79 |
| `keyboard.spec.ts` | Paste `a, b, c` yields three chips | 73 |
| `keyboard.spec.ts` | Pasted newlines (LF and CRLF) split | 14 (browser path) |
| `keyboard.spec.ts` | `maxTags` blocks and announces | 76 |
| `keyboard.spec.ts` | 500 character label stays inside the container, remove stays clickable | 96 |
| `keyboard.spec.ts` | Delimiter options change what commits | 13 (browser path) |
| `ime.spec.ts` | Enter during composition does not commit, after composition it does (Chromium, CDP) | 93, 34, 39, 40 |
| `ime.spec.ts` | Comma during composition is not a delimiter (Chromium, CDP) | section 11, IME |
| `rtl.spec.ts` | RTL mirrors layout, ArrowRight at caret start goes to the last chip | 95, 38 |
| `rtl.spec.ts` | Arabic, Hebrew and mixed labels stay inside the container | section 11, RTL |
| `forms.spec.ts` | Submit exposes `FormData.getAll` in order, draft not submitted, reset restores default | 86, 87, 89, 104 |
| `forms.spec.ts` | Hidden inputs carry values, visible input has no `name` | 87 |
| `forms.spec.ts` | `required` with zero tags blocks submit and focuses the field | 90 |
| `forms.spec.ts` | react-hook-form: validation, focus on error, reset | 91 |
| `async.spec.ts` | Slow old response never overwrites the newer result (route delay) | 52 |
| `async.spec.ts` | Three quick keystrokes produce one request | 50 |
| `async.spec.ts` | Failing source shows the error message | 53 |
| `async.spec.ts` | Loading state (`data-loading`) while pending | section 11, async |
| `mobile.spec.ts` | Touch tap selects a suggestion, no horizontal page scroll | 103 (plain tap), 94 |
| `mobile.spec.ts` | Delimiter inserted without keydown (Android keyboard path) creates a tag | 94 |
| `mobile.spec.ts` | Tables scroll inside their region at phone width | demo only |
| `theme.spec.ts` | OS dark scheme respected, chip contrast at least 4.5:1 | 100 |
| `theme.spec.ts` | System, light, dark choice persists | demo only |
| `theme.spec.ts` | Presets change the component through CSS variables only | 10 (theming) |
| `popup.spec.ts` | Popup flips above near the viewport bottom and stays inside it | 101 |
| `popup.spec.ts` | Popup opens below when there is room | 101 |
| `focus.spec.ts` | Clicking a suggestion keeps focus in the input | 70 |
| `focus.spec.ts` | Removing a chip by mouse returns focus to the input | section 11, focus |
| `focus.spec.ts` | Label click focuses the input | section 11, focus |
| `focus.spec.ts` | Visible focus ring on the focused field | 99 (partial) |
| `focus.spec.ts` | Tab closes the popup and moves on | section 6, Tab |
| `focus.spec.ts` | At most one chip is a tab stop | 68 |
| `focus.spec.ts` | readOnly and disabled block edits | 66 |
| `a11y.spec.ts` | axe, light and dark: closed, popup open, RTL plus readOnly | 67 (with colour contrast) |
| `a11y.spec.ts` | axe, disabled state including chips | 67 |
| `a11y.spec.ts` | axe with the theme forced through the toggle | 100 |
| `ssr.spec.ts` | Server HTML already has the combobox markup | SSR smoke |
| `ssr.spec.ts` | Hydration without console errors, interaction works | SSR smoke, StrictMode |
| `ssr.spec.ts` | Ids identical before and after hydration | section 11, SSR |

## Regression cases from the library review (`regressions.spec.ts`)

| Test | Bug |
|---|---|
| `data-theme="dark"` on an ancestor darkens the component with an OS light scheme | stylesheet overriding `color-scheme` |
| Tab as delimiter accepts the highlighted option with the popup open | Tab rule |
| Tab as delimiter commits the draft when nothing is highlighted | Tab rule |
| readOnly: Ctrl+A then Backspace removes nothing (all engines) | locked state |
| Paste consumes the typed draft as first piece, one `onChange` | paste with draft |
| Inline async function does not refire on re-render, `suggestionsKey` does | async identity |
| Disabled chips are `aria-disabled` and out of the tab order | disabled state |

## Assistive technology, IME, touch (see `docs/reference/testing.md`)

| File | What |
|---|---|
| `a11y-tree.spec.ts` | Accessibility tree and live region text per state, all engines |
| `assistive/flows-live-region.spec.ts` | Screen reader flows against a live-region reader, all engines |
| `assistive/*.sr.ts` | Real VoiceOver, NVDA, Orca through Guidepup (`pnpm e2e:assistive`, workflow `assistive.yml`) |
| `ime.spec.ts`, `ime-cdp.spec.ts` | Japanese, Chinese, Korean flows, Safari ordering, 30 ms guard, CDP IME in Chromium |
| `touch/touch.touch.ts` | Taps, long press, swipe, virtual keyboard, hit areas: 4 devices x 3 engines (`pnpm e2e:touch`) |
| `touch/reorder.touch.ts` | A tag dragged by touch on the playground. Real touch input in Chromium, dispatched touch and pointer events on the pressed element in Firefox and WebKit |
| `touch/features.touch.ts` | Taps on move buttons, the cancel button of a pending tag, grouped options with icons (44 px rows), options in both portal modes and in the windowed list, recent tags with the list kept open |

## Optional features on the real site (`playground/*.spec.ts`)

The playground has a control for every optional feature. These specs switch the controls on and use the site as a user does, in all three engines. `playground/support.ts` holds the shared steps.

| File | What |
|---|---|
| `playground/reorder.spec.ts` | Alt+Arrow, Alt+End, edges and their announcements, focus stays on the moved tag, hint and `aria-keyshortcuts`, right to left, mouse drag with drop marker, a fast move that first reaches another tag, a click that moves nothing, Escape, move buttons and their disabled edges, disabled field, axe |
| `playground/history.spec.ts` | Ctrl or Cmd+Z and Shift+Z with announcements and `onChange` reasons, a paste as one step, a removal by mouse, native undo while the input holds text, no feature no undo, undo of a move, axe |
| `playground/async-validate.spec.ts` | Pending tag with `aria-busy` and announcement, acceptance, rejection with text put back, `aria-invalid` and announcement, cancel button, entry order of several verdicts, axe while pending and after a rejection |
| `playground/suggestions.spec.ts` | Groups in the accessibility tree, arrow keys skip headings, click on a heading, option name and description, icon in option and tag, axe in light and dark |
| `playground/virtual.spec.ts` | 50,000 options: rendered window, `aria-setsize` and `aria-posinset`, Ctrl or Cmd+End, active descendant in view, filtering with announcement, click after scrolling, axe |
| `playground/portal.spec.ts` | Top layer and container element: popup under the field and as wide, references of the input resolve, keyboard and mouse pick, focus stays, click outside closes, axe |
| `playground/recent.spec.ts` | Recent tags on focus with announcement, order after adding and removing, async source without a request, `showOnFocus` off and on, axe |
| `playground/paste-quote.spec.ts` | A quoted piece with and without `pasteQuote`, doubled quotes, one `onChange`, announcement |
| `playground/state-reducer.spec.ts` | The three recipes: refused duplicate with own message (shown, announced, no `onChange`, paste keeps the rest), upper case tags in events and speech, list stays open after Enter and click, axe |
| `playground/code.spec.ts` | The printed JSX names every feature the controls switch on, and the default playground renders no feature markup |

## Groups, rich options, native forms (library fixture, not the demo)

These specs mount `tests/fixtures/suggestions-app.tsx` through `support/fixture.ts`, which bundles it with the library sources. They do not load the demo.

| File | What |
|---|---|
| `suggestions-groups.spec.ts` | Accessibility tree of grouped options, keys skipping headings and disabled options, click on a heading, filtering inside groups, layout, custom headings, axe |
| `suggestions-rich.spec.ts` | Option name and description, icon in option and tag, ellipsis and title on hover, markup shown as text, right to left, axe in light and dark |
| `forms-native.spec.ts` | `required` message and focus on a failed submit, `form` attribute, reset button and `form.reset()`, Enter in a field outside its form |

## Popup layer (`popup-*.spec.ts`)

These specs serve their own page from memory (`e2e/support/popup-fixture.ts` bundles `tests/fixtures/popup-app.tsx` from the library sources with Vite), so they need no demo build. The page runs under StrictMode with the development build of React, the frame time tests use the production build.

| File | Case |
|---|---|
| `popup-portal.spec.ts` | Top layer and portal container, each in a plain, `overflow: hidden`, transformed and shadow DOM parent: attached to the field, not clipped, themed by ancestor variables |
| `popup-portal.spec.ts` | `aria-controls` and `aria-activedescendant` resolve in the tree of the input, no `aria-owns` |
| `popup-portal.spec.ts` | Click on an option and on the popup padding keeps focus and fires no blur, click outside closes |
| `popup-portal.spec.ts` | Flip above near the bottom edge, follow page scrolling, right to left, inside an iframe, axe |
| `popup-portal.spec.ts` | Without a portal the active option scrolls into view and the page does not scroll |
| `popup-virtual.spec.ts` | 10,000 options: rendered window, set size and position, End, Home, PageUp, PageDown, wrap, active descendant on every ArrowDown, pinned active option, no jump with variable heights, groups, click after scrolling, reset on typing, both portal kinds, axe |
| `perf/popup-virtual.perf.ts` | Own config (`pnpm e2e:perf`), not part of `pnpm e2e` or of the gate. 50,000 options: frame times while scrolling and while holding ArrowDown (median within a 60 Hz frame, 95th percentile within two), opening and jump to the end under 100 ms, typing with 63 key presses (frame times, and the 95th percentile of the time from a key press to the painted frame under 100 ms) |
| `popup-recent.spec.ts` | Recent tags on focus, limit, announcement, function source, update after add and remove, with top layer and windowed list |

## Not covered here

| Spec case | Why |
|---|---|
| 99 (no ring on mouse click) | The library styles `:focus-within` on the field, so the ring also shows for mouse focus by design. |
| Native validation bubble | Browsers do not expose it. The test asserts `checkValidity()` and focus instead. |
| Whole-page axe after an asynchronous rejection, Firefox | Playwright's Firefox crashes the page when axe scans the whole document in that state (every run, in the test runner only). `playground/async-validate.spec.ts` scans the component there and the whole page in Chromium and WebKit. |
| Touch drag in Firefox and WebKit as a real gesture | Playwright has real touch input in Chromium only. The other engines get the same touch and pointer events dispatched on the pressed element. |

## Website (`hero.spec.ts`, `site.spec.ts`, `platform.spec.ts`, `mobile.spec.ts`, `a11y.spec.ts`)

Component behaviour is tested on `/playground/`, forms on `/docs/recipes/`. These cases cover the site itself.

| File | Test |
|---|---|
| `hero.spec.ts` | The hero preview lists exactly what the real list opens with, in the same place, and opening the list moves nothing |
| `hero.spec.ts` | The preview is inert, a click on the stage focuses the input |
| `hero.spec.ts` | Install tabs switch without moving anything, arrow keys work, the choice persists |
| `hero.spec.ts` | Copy gives inline and announced feedback, the copied sample pastes into three tags (Chromium) |
| `hero.spec.ts` | The landing page states only what is verified, and has no em dashes |
| `site.spec.ts` | Cumulative layout shift is exactly 0 on every page type, light and dark, and on a throttled connection (Chromium) |
| `site.spec.ts` | Fonts are self-hosted, preloaded and used |
| `site.spec.ts` | Header: current section, transparent at the top, constant height |
| `site.spec.ts` | Search finds a docs page, slash opens it, 404 page, metadata, social card, sitemap, no broken internal links |
| `site.spec.ts` | Docs pages come from `docs/`: title, edit link, rewritten links |
| `platform.spec.ts` | Shortcuts show the modifier of the platform (macOS, Windows, Linux), with spoken names, no layout shift, and a neutral default without JavaScript |
| `mobile.spec.ts` | No page scrolls sideways at 390px, tables scroll in their own box, 40px header targets, menu sheet, docs sidebar |
| `a11y.spec.ts` | axe on every page type in light and dark, plus the playground states |
| `theme.spec.ts` | Theme applied before first paint, system, light and dark through one toggle, neutral page colours |
