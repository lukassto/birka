# Accessibility

This page describes the ARIA structure birka renders, the decisions behind it, and which checks exist and which do not. The base is the WAI-ARIA Authoring Practices combobox pattern (editable combobox with list autocomplete) and ARIA 1.2.

## What markup does birka render?

```html
<div data-ti-root id="R" dir data-state="open|closed" data-disabled data-readonly data-invalid
     data-loading data-max-reached data-has-tags>
  <label data-ti-label id="R-label" for="R-input">Label</label>   <!-- only with the label prop -->
  <div data-ti-box>
  <div data-ti-field>
    <ul data-ti-tags id="R-tags" aria-label="Selected tags">
      <li data-tag data-tag-key="react" id="R-tag-react" tabindex="0|-1" aria-labelledby="R-tag-react-label" title="description">
        <span id="R-tag-react-label" data-ti-tag-label dir="auto">React</span>
        <button data-ti-remove type="button" tabindex="-1" aria-label="Remove React"><span aria-hidden="true">&times;</span></button>
      </li>
    </ul>
    <span data-ti-limit id="R-limit">Maximum of 5 tags reached.</span>  <!-- only at the limit; the input's aria-describedby points at it -->
    <input data-ti-input id="R-input" type="text" role="combobox" aria-expanded="true|false"
           aria-controls="R-listbox" aria-autocomplete="list" aria-haspopup="listbox"
           aria-activedescendant="R-opt-3" aria-invalid aria-describedby aria-required aria-readonly
           autocomplete="off" />
  </div>
  <div data-ti-popup hidden>
  <ul data-ti-listbox id="R-listbox" role="listbox" aria-multiselectable="true" aria-label aria-busy>
    <li data-option id="R-opt-3" role="option" aria-selected="false" aria-posinset="4" aria-setsize="8"
        aria-describedby="R-opt-3-desc">                               <!-- only with a description -->
      <span data-ti-icon aria-hidden="true">...</span>                 <!-- only with renderIcon -->
      <span data-ti-option-text>
        <span data-ti-option-label dir="auto">Re<mark data-match>ac</mark>t</span>
        <span data-ti-description id="R-opt-3-desc" aria-hidden="true" dir="auto">A library</span>
      </span>
    </li>
    <li data-ti-group-item role="presentation">                        <!-- per group, with grouped suggestions -->
      <ul data-ti-group role="group" aria-labelledby="R-group-ui-label R-group-ui-count">
        <li data-ti-group-heading role="presentation">
          <span data-ti-group-label id="R-group-ui-label" dir="auto">UI</span>
          <span data-ti-group-count id="R-group-ui-count">3 of 12</span>  <!-- only with showGroupCounts -->
        </li>
        <li data-option role="option" ...>...</li>
      </ul>
    </li>
  </ul>
  <div data-ti-popup-status="loading|error|empty" aria-hidden="true">text</div>
  </div>
  </div>
  <div data-ti-error id="R-error" hidden></div>
  <div data-ti-sr id="R-status" role="status" aria-live="polite" aria-atomic="true"></div>
  <input type="hidden" name="tags" value="React" />                <!-- per tag, with name -->
</div>
```

All ids derive from `id` or `useId`, so they match between server and client. Tag ids in the DOM are `encodeURIComponent(tag.id)`, so `aria-labelledby` works for labels with spaces. Disabled tags have `tabindex="-1"` and `aria-disabled="true"`. The `data-ti-box` wrapper contains the field and the popup. `data-tag-key` holds the raw tag id.

## Which decisions matter?

- **Combobox on the input.** `aria-autocomplete="list"`, because suggestions are filtered and nothing is completed inline. Inline completion interacts badly with IME and mobile keyboards.
- **Active option by `aria-activedescendant`.** DOM focus never moves into the list. Every rendered option has `aria-posinset` and `aria-setsize`.
- **The active option is visible.** When the highlight moves, the list scrolls as far as needed to show the option. The page never scrolls.
- **The listbox is what scrolls.** With the default stylesheet the `role="listbox"` element is the scroll container, not the popup around it. It is the element the combobox controls, so it is a combobox popup for assistive technology and for axe (`scrollable-region-focusable`), and it needs no tab stop of its own. A windowed list keeps this: its rows sit in a presentational inner list inside the listbox.
- **A windowed list keeps its numbers.** With `VirtualListbox` only some options are in the DOM, so each one states `aria-posinset` and `aria-setsize` for the whole list, which is what screen readers read as "3 of 50,000". The active option is always rendered, also when the list is scrolled away from it, so `aria-activedescendant` never dangles. A screen reader that explores the list by touch or with its own cursor reaches the rendered rows only. The keyboard reaches every option.
- **A portal does not change the references.** The input keeps `aria-controls` and `aria-activedescendant`, and there is no `aria-owns`. In the top layer the popup does not move in the DOM. A portal container has to be in the same document or shadow tree as the input, because id references do not cross that boundary.
- **Recent tags are announced.** When the list opens without a query and lists `recent` tags, the live region says how many (`recentCount`).
- **The listbox always exists.** It is `hidden` when closed, so `aria-controls` never points at a missing element.
- **Tags are not options.** They are a labelled list. Each tag is focusable with a roving tabindex and has its own remove button, named through the `removeTag` message. The remove button is out of the Tab order, Backspace and Delete on the tag do the same.
- **The create row is a real option.** It has its own id and text, so arrow keys reach it.
- **An option is named by what it shows.** The name comes from the content, never from an `aria-label` that could differ from the visible text (WCAG 2.5.3, label in name). In the default layout the description is taken out of the name with `aria-hidden` and attached with `aria-describedby`, so the name stays short and the position ("2 of 8") follows it directly. Icons are `aria-hidden`. With `renderSuggestion` the name is the rendered content, and birka attaches nothing.
- **Groups are `role="group"` inside the listbox.** This is the structure of the Authoring Practices example "listbox with grouped options", and ARIA 1.2 allows `group` as a child of `listbox`. Each group is named by its heading through `aria-labelledby`. The heading and the wrapping `<li>` are `role="presentation"`, so the listbox owns only groups and options. Headings have no id as active descendant and are skipped by every key. `aria-posinset` and `aria-setsize` count across the whole list, in line with the announced result count. A group whose heading is not rendered (custom heading, or a window that starts inside the group) is named with `aria-label`.
- **`required` uses the browser's validation on the text input.** While there is no tag, the input has a custom validity with the `required` message. A failed submit focuses the real input, not a hidden stand-in. See [ADR 0009](../adr/0009-no-form-associated-custom-element.md).
- **Loading, error and empty are a status row, not options.** An unselectable option would mislead assistive technology. The popup shows the text in `data-ti-popup-status`, which is `aria-hidden` because the live region carries the same text (`loading` debounced, then `error` instead of a count, or `noResults`). The listbox stays option-only, gets `aria-busy` while loading, and `aria-expanded` is true only with real options. An async error does not set `aria-invalid`.
- **Accessible name.** Without `aria-label`, `aria-labelledby` or `label`, development builds log a `console.warn`.
- **Announcements are polite and atomic.** One live region per instance. Result counts are debounced by 300 ms, add and remove are immediate. New text replaces the old one in a single update, so it is there at once and does not depend on the page painting a frame. To repeat identical text the region is cleared first and set again after 100 ms (`DEFAULTS.announceRepeatMs`), by a timer. The catalog of messages is in [messages](messages.md).
- **The limit message is linked.** At `maxTags` with typing blocked, `data-ti-limit` holds the `maxReached` text and the input's `aria-describedby` references it.
- **Errors are linked.** The error text sits in `data-ti-error`, referenced by `aria-describedby` on the input while it is shown, and rejection texts are also announced.
- **Tab is not trapped.** Tab leaves the field by default. See [ADR 0006](../adr/0006-tab-leaves-the-field.md).
- **Target size.** The remove button is at least 24 by 24 CSS pixels, 32 on coarse pointers, with a 44 pixel hit area through `::after` (WCAG 2.2, 2.5.8).
- **Not colour alone.** The error text gets a warning sign, the match highlight is a `<mark>`, and the focus ring uses `--ti-focus-ring`.
- **Reduced motion.** The only transition, the tag background, is off under `prefers-reduced-motion: reduce`.

## How are reordering and pending tags exposed?

Dragging is never the only way: Alt+Arrow and Alt+Home or End move the focused tag, and `moveButtons` gives single-pointer buttons, which covers WCAG 2.5.7 (Dragging Movements). Each movable tag has `aria-describedby` pointing at a hidden instruction and `aria-keyshortcuts`. A move is announced through the live region as "moved to position n of m", and the moved tag keeps focus. A tag that is still being validated is a list item with `aria-busy="true"`, announced as "Checking {label}." and named by its text. Its cancel button has the name "Cancel checking {label}". The rejection of a pending tag is announced and set as the input error.

## How are groups announced?

The markup follows the Authoring Practices, and Chromium, Firefox and WebKit expose it as a named group with its options (checked with accessibility tree snapshots in `e2e/suggestions-groups.spec.ts`). What a screen reader says is up to the screen reader. Published results (a11ysupport.io for `role="group"`, tests by Adrian Roselli) report that NVDA, JAWS and VoiceOver on macOS convey the group name when focus enters a group, and that VoiceOver on iOS and TalkBack often skip it. birka moves the highlight with `aria-activedescendant`, where support is weaker than with real focus. This has not been checked with a screen reader here. A group name is therefore extra context: the option label must make sense without it.

The same holds for descriptions: how a screen reader handles `aria-describedby` on an active descendant differs between products and has not been checked here.

## What has been checked?

| Check | How | Covers |
|---|---|---|
| Roles, names, ids, `aria-*` wiring, one status region, one tab stop | Component tests with Testing Library in `tests/ui/aria.test.tsx` | Closed, open, invalid, disabled and read-only states |
| Static axe rules | `vitest-axe` in jsdom, in the same test file | Closed, open, invalid and disabled. Colour contrast rules do not run in jsdom. |
| Groups, rich options, render props | Component tests with axe in `tests/ui/groups.test.tsx` and `tests/ui/rich.test.tsx`, real engines with axe in `e2e/suggestions-*.spec.ts` | Group names, keys skipping headings, names and descriptions of options, icons, truncation, markup shown as text, right to left |
| Keyboard map and announcements | Unit tests of the keymap and reducer, component tests | Every key in [keyboard](keyboard.md) that has a row in the test lists |
| Windowed list, portal and recent tags | Component tests with a mocked layout (`tests/ui/virtual.test.tsx`, `portal.test.tsx`, `recent.test.tsx`) and `e2e/popup-*.spec.ts` in Chromium, Firefox and WebKit, with axe | Set size and position, valid active descendant after every key, 60 fps with 50,000 options, top layer and container in clipped, transformed, shadow DOM, iframe and right-to-left layouts |
| Real browser behaviour | Playwright end-to-end tests in Chromium, Firefox and WebKit, with axe on the demo | See `e2e/COVERAGE.md` for the cases |

## How far do the checks reach?

Real screen readers are driven through Guidepup: VoiceOver on macOS with WebKit and Chromium, NVDA on Windows with Chromium and Firefox (`pnpm e2e:assistive`, run by `.github/workflows/assistive.yml` every night and on demand, not on pull requests). Nine flows assert the spoken phrases for label and role, suggestion count, option position, add, remove, tag limit, async states, German and Russian. Every `pnpm e2e` run also plays the same flows against a live-region reader in Chromium, Firefox and WebKit, and asserts the accessibility tree in 11 states (`pnpm e2e:assistive:model`). IME is asserted with real composition through the DevTools protocol in Chromium and with synthesised event sequences in all three engines (`pnpm e2e:ime`). Touch is asserted on four emulated device descriptors in all three engines (`pnpm e2e:touch`). The commands, flows and drivers are described in [testing](testing.md). Screen reader coverage is NVDA, which runs the flows on Windows, and VoiceOver, which runs them as a diagnostic on macOS; TalkBack, JAWS and physical touch devices are not part of the suites. If you find a difference, please file a bug with the screen reader and browser versions.
