# API and behaviour changes (for the docs agent)

Library changes after the independent review. Everything here is implemented and covered by `tests/regression/`.

## Props and defaults

- `suggestionsKey?: unknown` (new). Changing it clears the suggestion cache and refetches the current query. A new `suggestions` function identity no longer restarts or clears anything (inline `async q => ...` is safe). Replaces the former "function identity change clears the cache" rule.
- `suggestions` is generic in `T`: a function returning tags makes `onChange` receive `Tag[]`. When the type cannot be inferred statically, the runtime learns it from async results that are tag objects. Order: `valueType`, then `value`/`defaultValue`/static `suggestions`, then learned from async results, then `string`.
- `onReject(raw, reason, info: { count })` gets a third argument. At most 20 reject events are emitted per commit (`DEFAULTS.maxRejectEvents`); the rest are aggregated per reason as one event with `raw: ''` and `count` set. Paste overflow beyond `maxPasteItems` counts as `max`.
- `allowCreate={false}` now applies to every path (typing, paste, delimiter splitting, `addOnBlur`, `handle.add` strings): free text is accepted only if it resolves to a known suggestion (for async sources: the latest results). Otherwise it is rejected with `not-allowed` and the `notAllowed` message. Tag objects always pass.
- All defaults live in `DEFAULTS` (`core/config.ts`), including `allowCreate`, `showCreateOption`, `maxTags`, `maxTagsBehavior`, `tabBehavior`, `pasteBehavior`, `serialize`, `openOnType`, `closeOnSelect`, `loop`, `hideSelected`, `ignoreDiacritics`, `caseSensitive`, `emptyQueryStatic/Async`.
- `birka/core` exports `DEFAULTS` as before; the English catalogue now lives in `core/en` (`birka/locales/en` re-exports it). `core` no longer imports from `locales`.

## Semantics

- **Source query**: the async source receives the trimmed raw query (`Müller`), never the folded one. The cache key is the folded query.
- **Stale results**: results are shown only for the query they were fetched for. From the moment the query changes until results arrive, the list is empty and `data-loading` / `aria-busy` are set (no stale list during debounce).
- **Tab as delimiter**: with `delimiters` containing `'Tab'`, Tab with a non-empty draft accepts the highlighted option if the popup is open and one is highlighted, otherwise commits the draft. Without `'Tab'` in `delimiters`, Tab moves focus (`tabBehavior: 'accept'` still accepts a highlighted option).
- **`handle.add(tag)`** passes a `Tag` object through unchanged (id, value, data). Strings still go through `transform`. The draft is kept (it is not part of an API add).
- **Paste** clears the draft it consumed (the typed draft is prepended to the pasted pieces).
- **Editing**: the edited tag's `value` is re-derived from the new label (explicit `value` is dropped unless the tag had one, in which case it becomes the new label or the `transform` result's `value`). A label-derived `id` (string values) follows the new label so controlled string arrays keep their chip, and focus returns to it.
- **replace-last** only removes the last tag when the new piece is accepted.
- **Locked states**: `readOnly`/`disabled` block Ctrl+A selection, chip selection, Backspace/Delete removal and `REMOVE_SELECTED`. Disabled chips have `tabindex=-1` and `aria-disabled="true"`.
- **Folding**: diacritics are removed only on Latin and Greek letters. Cyrillic (й, ё), kana, Hangul and Indic marks are kept (мой is not мои, か is not が). Greek final sigma ς folds to σ, ß to ss. Duplicate detection uses the same fold, so `Café` equals `cafe` but `мой` differs from `мои`. There is no ё/е folding option.
- **Rejected typed piece on the input path** (mobile `,` through `input` events) keeps the piece without the trailing delimiter in the draft.
- **Clipboard**: copy/cut tolerate a missing or denied Clipboard API; cut still removes the tag.
- **Safari**: `mousedown` on a remove button is prevented, so the field does not blur (no `addOnBlur` commit, popup stays).
- **Announcements**: `tagAdded`, `tagRemoved` and `tagsSelected` are plural messages (`{one, other}`, ru also `few`, `many`). `created` is announced when the create option is used. `loading` is announced (debounced 300 ms) while an async request is pending. After an async error the `error` message is announced instead of a result count.
- **Dev warnings**: a missing accessible name (no `aria-label`, `aria-labelledby` or `label`) logs a development-only `console.warn`. The dev check is the bundler-replaceable `process.env.NODE_ENV !== 'production'` inside a try/catch.
- **Validity input** (`required`) is not rendered when `disabled`.
- **DOM ids**: chip ids are `encodeURIComponent(tag.id)` so `aria-labelledby` works for labels with spaces; the raw id is in `data-tag-id`.
- `package.json` `files` now includes `NOTICE`.

## CSS hooks

- New wrapper `[data-ti-box]` around field and popup. The popup is placed against it (fallback: absolute below the box) instead of against the root, so it never lands below the error text.
- The stylesheet no longer sets `color-scheme`. Set `color-scheme: light dark` (follow OS) or `dark`/`light` on `:root` or any ancestor, or `data-theme="dark|light"` on an ancestor or on the root element.
- `--ti-*` tokens are read with fallbacks and never redeclared, so any ancestor (or `:root`) can set them. New tokens: `--ti-disabled-bg`, `--ti-disabled-fg`, `--ti-disabled-chip-bg`, `--ti-disabled-chip-fg`.
- Disabled uses explicit colours (no `opacity`), keeping 4.5:1 contrast.
- At the tag limit `[data-ti-root][data-max-reached] [data-ti-input]` collapses to a 1px, invisible but focusable input.
- `@media (forced-colors: active)` block: active option and selected chip use `Highlight`/`HighlightText`, disabled chips `GrayText`.
- Popup with CSS anchor positioning (`@supports (anchor-scope: --a) and (position-area: block-end)`): `position: fixed`, `position-area: block-end`, `position-try-fallbacks: flip-block`, `position-try-order: most-block-size`, width from `anchor-size(width)`. Verified in Chromium: opens below near the top, flips above near the bottom. Transformed ancestors break `position: fixed`; use `classNames`/own CSS in that case.

## Popup, limit message, touch and RTL (persona review)

- **Popup structure**: `[data-ti-popup]` wraps the listbox and a status row `[data-ti-popup-status="loading|error|empty"]` (visual only, `aria-hidden`; the live region carries the same text). New headless getters: `getPopupProps()`, `getPopupStatusProps()`, `getLimitProps()`; `state.popupStatusText` and `state.limitText`. The popup is shown while loading, on error and when nothing matches (`noResults`), even without options. The listbox itself stays option-only and `aria-expanded` only reflects real options.
- **Async error** is shown in the popup row, no longer in `[data-ti-error]` below the field, and does not set `aria-invalid`. Validation errors (duplicate, invalid, length) still use `[data-ti-error]`.
- **Placement**: opens below by default, flips above only when it does not fit (`position-try-fallbacks: flip-block`, no `position-try-order`, no area-based max-height). Verified in Chromium at 1440x900: below at y=300 and y=20, above near the bottom; RTL edges equal the field edges.
- **Tag limit**: when typing is blocked at `maxTags`, an inline `[data-ti-limit]` (id `ids.limit`) with the `maxReached` message sits inside the field in the space of the collapsed input (no layout jump) and is referenced by the input's `aria-describedby`. en/de/ru catalogues already had the text.
- **Touch**: with `(pointer: coarse)` the remove button is 32px (`--ti-target`) and its hit area is 44px (`--ti-hit`, via `::after`, no visual growth). Verified with Chromium `isMobile` + `hasTouch`: button 32x32, points 5px outside still hit it.
- **RTL**: the typed text in the create option is wrapped in `<bdi>`, so quotes and punctuation stay in place.
- **Ids**: all generated ids come from one `useId` base per instance (`<base>-tag-<encoded id>`, `-opt-<index>`, ...), so they are unique and whitespace-free. The `id="React"` hits in the prerendered demo were `data-tag-id="React"` attributes; the attribute is renamed to `data-tag-key` to avoid the confusion (it holds the raw tag id).

## Optional features: reorder, history, async validate, quoted paste

Tests: `tests/core/reorder.test.ts`, `history.test.ts`, `validate-async.test.ts`, `split-quote.test.ts` and `tests/features/*.test.tsx`.

- **Feature seam.** New option `features?: readonly Feature[]` (type `Feature`, `FeatureEnv` exported). A feature can wrap the pure reducer (`reducer: Enhancer`), add key handling (`keys: KeyExtension`), handle extra effects (`effect`), add chip props (`tagProps`), supply component parts (`parts`), extend the handle (`handle`) and clean up on unmount (`dispose`). The reducer and key hooks are optional fields on the core types, so `reduce`, `decideKey` and `birka/core` behave as before without features.
- **New entry points** `birka/reorder` (`reorder`, `moveTag`, `nearestIndex`, `resolveTarget`, `withReorder`), `birka/history` (`history`, `withHistory`), `birka/async-validate` (`asyncValidate`, `withAsyncValidate`, `wrapValidate`). Size budgets in `.size-limit.json`, build entries in `tsdown.config.ts`.
- **Reorder.** Props `reorderable`, `onReorder(tag, { from, to, tags })`, component prop `moveButtons`. `ChangeDetail.reason` gains `reorder`. New actions `MOVE_TAG`, effect `reorder`. Keys Alt+ArrowLeft/Right (flipped in RTL), Alt+Home/End on a focused tag. Pointer drag with a 4 px threshold (`DEFAULTS.dragThresholdPx`), `data-dragging`, `data-drop-target`, `data-reorderable`. Hint element `ids.hint`. Hook: `state.reorderable`, getters `getMoveProps`, `getReorderHintProps`. Messages `tagMoved`, `tagAtStart`, `tagAtEnd`, `moveTagEarlier`, `moveTagLater`, `reorderHint`.
- **History.** Props `history`, `historyLimit` (`DEFAULTS.historyLimit` 100). `ChangeDetail.reason` gains `undo` and `redo`. Actions `UNDO`, `REDO`. Ctrl or Cmd+Z, with Shift or Ctrl+Y redo; with a non-empty draft the field keeps its native undo. Form reset clears the history. Messages `undone`, `redone`, `nothingToUndo`, `nothingToRedo`.
- **Async validate.** `validate` may return a Promise (needs the feature). Its context gains `signal: AbortSignal` for every validator. `TagsState.pending`, actions `VALIDATED`, `CANCEL_PENDING`, effects `validate`, `cancelValidate`. `runPipeline` returns `pending` and takes `reserved`. Hook: `state.pending`, getters `getPendingProps`, `getCancelPendingProps`, handle `validateAsync()`. Pending chips use `data-pending` and `aria-busy`. Messages `validating`, `cancelValidation`, `tagRejected`. Edits of existing tags only use the synchronous verdict.
- **Quoted paste.** Option `pasteQuote?: boolean | string` (default off, `true` is `"`, `DEFAULTS.quoteChar`). `splitByDelimiters` takes `quote`.
- **CSS.** Added selectors for `[data-pending]`, `[data-ti-move]`, `[data-reorderable]`, `[data-dragging]`, `[data-drop-target]` at the end of `styles.css`, using the existing `--_*` tokens, plus them added to the chip and remove-button rules.

## Grouped suggestions, rich content, form integration

Tests: `tests/core/groups.test.ts`, `tests/ui/groups.test.tsx`, `rich.test.tsx`, `forms-integration.test.tsx`, `fixture.test.tsx`, and in real engines `e2e/suggestions-groups.spec.ts`, `suggestions-rich.spec.ts`, `forms-native.spec.ts`.

- **Groups.** Options `groups?: (string | { id, label? })[]`, `getGroup?: (tag) => string | undefined` (default `tag.group`), `maxPerGroup?: number` (`DEFAULTS.maxPerGroup`, Infinity). `Tag.group?: string`. `Option.group?: SuggestionGroup` with `{ id, label, count, total }`. Order: ungrouped, declared groups, other groups in source order, create row last. `maxSuggestions` is shared one row per group and round. Without any group the list is the same slice as before.
- **Row model.** `SuggestionRow` (`HeadingRow | OptionRow`), `toRows(options)`, `toSections(rows)` in `src/core/rows.ts`, exported from `birka/core` and `birka/headless`. `state.rows` on the hook. `Listbox` takes an optional `rows` window. Structurally compatible with `RowDescriptor` of the virtualiser (`key`, `kind`).
- **Group markup.** `ul[role=listbox] > li[role=presentation][data-ti-group-item] > ul[role=group][aria-labelledby] > li[role=presentation][data-ti-group-heading] + li[role=option]`. Getters `getGroupProps(group, { heading?, count? })`, `getGroupHeadingProps()`, `getGroupLabelProps(group)`, `getGroupCountProps(group)`, `groupCountText(group)`. Ids `ids.groupLabel(id)`, `ids.groupCount(id)`, `ids.optionDescription(index)`.
- **Option naming (changed).** Options are named from their content. The default layout hides the description from the name (`aria-hidden`) and attaches it with `aria-describedby`. Before, the description was part of the name. `getOptionProps(option, index, parts?)` takes `{ description?: boolean }`. An `aria-label` or `aria-labelledby` on the option was tried and dropped: axe `label-content-name-mismatch` fails in real engines when the visible text is longer than the name.
- **Option markup (changed).** Default content is `[data-ti-icon]? + [data-ti-option-text] > [data-ti-option-label] + [data-ti-description]?`. The ellipsis rule moved from `[data-option] > span:first-child` to `[data-ti-option-label]`. `[data-option]` is a flex row now.
- **Component props.** `renderIcon(tag, { slot })`, `renderGroupHeading(group, { countText })`, `renderEmpty({ query, text })`, `renderLoading({ query, text })`, `showGroupCounts` (`DEFAULTS.showGroupCounts`, false). `SuggestionRenderContext` gains `icon` and `group`, `ChipRenderContext` gains `icon`. Exported types `GroupHeadingRenderContext`, `IconRenderContext`, `StatusRenderContext`, `SuggestionGroup`, `SuggestionRow`, `GroupFn`, `GroupLike`. `state.popupStatus` on the hook.
- **Truncation.** Option labels, descriptions, group labels and tag labels set `title` to their text on pointer enter while they are cut off, and remove it otherwise.
- **Messages.** New keys `groupCount` (plural), `groupCountLimited` (`count`, `total`), `required`, in en, de and ru.
- **CSS.** New selectors `[data-ti-option-text]`, `[data-ti-option-label]`, `[data-ti-icon]`, `[data-ti-group]`, `[data-ti-group-item]`, `[data-ti-group-heading]`, `[data-ti-group-label]`, `[data-ti-group-count]`, `[data-ti-popup-status][data-ti-custom]`. New tokens `--ti-icon-size`, `--ti-icon-radius`, `--ti-group-border`, `--ti-group-heading-fg`, `--ti-group-heading-size`.
- **`required` (changed).** The hidden mirror input `[data-ti-validity]` and `validityProps` on the hook are gone. The text input carries a custom validity with `messages.required` while there is no tag. Reason: in Chromium, Firefox and WebKit the browser moved focus to the hidden, `aria-hidden` mirror after a failed submit. A `readOnly` field is no longer validated (native behaviour). Decision in `docs/adr/0009-no-form-associated-custom-element.md`.
- **`form`.** Also forwarded to the text input, so reset, validation and Enter work for a form elsewhere in the document. Before, reset did nothing for such a form.
- **Reset.** A cancelled `reset` event (`preventDefault`) no longer resets the tags.
- **E2E fixture.** `e2e/support/fixture.ts` bundles `tests/fixtures/suggestions-app.tsx` with the library sources and mounts it with `page.setContent`, so these specs do not need the demo site.

## Popup layer: windowed list, portal, recent tags

- **New entry point `birka/virtual`** (own size budget in `.size-limit.json`, nothing of it is in `birka`): `VirtualListbox`, `useVirtualList`, `layoutRows`, `windowRange`, `revealOffset`, `rowAt`, `rowsToRender`, types `RowDescriptor`, `WindowLayout`, `WindowRange`, `VirtualItem`, `VirtualList`, `VirtualListOptions`.
- **`listbox?: ComponentType<ListboxProps>`** (component prop, new): replaces the list of the popup. `ListboxProps` is exported from `birka`. Use `listbox={VirtualListbox}` with `maxSuggestions={Infinity}`.
- **`portal?: boolean | Element | DocumentFragment | (() => Element | DocumentFragment | null) | { container }`** (component prop, new). `true` uses the top layer (`popover="manual"`, the element does not move), a container uses a React portal into a `data-ti-portal` element. Types `PortalTarget` and `PortalContainer` are exported. Both are placed by script (`core/place.ts`: flip and shift), because CSS anchor positioning in the top layer failed for transformed and right-to-left fields in Firefox 147 during the browser tests.
- **`showOnFocus?: boolean`** (new, wins over `openOnFocus`, which stays), **`recent?: readonly T[]`**, **`maxRecent?: number`** (default `DEFAULTS.maxRecent`, 5). With `recent` entries the default of opening on focus is `true` for function sources too.
- **`Option.recent?: boolean`**, option attribute `data-recent`, option key `r:<id>` for recent entries.
- **New message `recentCount`** (plural, en/de/ru), announced debounced when the list opens with an empty query and recent entries. Empty-query opens without recent entries stay silent as before.
- **`DEFAULTS`**: `maxRecent`, `virtualRowSize`, `virtualOverscan`, `popupGap`, `popupViewportPadding`.
- **`getPopupProps()` now returns a `ref`**. Headless markup must keep it on the popup element: focus moving into the popup counts as inside the component (`onBlur`, `onFocus`), also when the popup is rendered outside of the root.
- **Markup**: the popup is followed by a hidden `<span data-ti-portal-origin>` inside `data-ti-box`. New attributes: `data-ti-portal`, `data-side`, `data-ti-virtual`, `data-ti-pinned`, `popover="manual"`.
- **CSS** (minimal): the private `--_*` variables are also defined on `[data-ti-portal]`, `[data-ti-popup][popover]` resets `margin-inline`, and three selectors keep group separators from taking room next to a pinned row.

### Behaviour fixes in existing code

- **Active option scrolls into view** in the regular list too. Before, with more options than fit into the popup, arrow keys moved the highlight out of sight (no scrolling at all in `src`).
- **Focus effects inside a shadow root or iframe**: `useTagsInput` looked up the input and tags with `document.getElementById`, which finds nothing in a shadow tree. It now uses the root node of the component.
- **Blur detection across realms**: `relatedTarget instanceof Node` is false for nodes of an iframe document, now duck typed.

## Lean base: features for groups and portal, listbox as scroll container

- **New entry points `birka/groups` and `birka/portal`.** `groups` and `portal` are `Feature` objects for the `features` prop. Without them `groups`, `getGroup`, `maxPerGroup`, `tag.group` and `portal` do nothing, and development builds warn. See `docs/adr/0011-optional-features-and-size-budgets.md`.
- **Group getters moved.** `getGroupProps`, `getGroupHeadingProps`, `getGroupLabelProps`, `getGroupCountProps` and `groupCountText` are exports of `birka/groups` and take the hook result as first argument. `groupOptions` and `toSections` moved there from `birka/core` and `birka/headless`. `buildOptions` takes `arrange` (`arrangeGroups`) to group.
- **Hook result**: new `features`. `Feature` has `messages`, `arrange` and `ui`.
- **Messages.** `defaultMessages` holds the base texts (`BaseMessages`). `Messages` is the complete catalog, as `birka/locales/*` export it. New key `editRejected`.
- **`DEFAULTS`** is built from the single exports of `src/core/defaults.ts`. Same keys and values.
- **The listbox scrolls**, not the popup around it. `VirtualListbox` renders its rows into an inner presentational list (`data-ti-window` > `data-ti-virtual`) that carries the padding. `ListboxProps.inner` passes the props of that list. The active option is revealed by the hook (`useRevealActive`), for headless markup too.
- **A closed listbox keeps the rows it closed with** while the popup is hidden, so a fading popup does not show the next list.
- **Read-only input**: Backspace and Delete are consumed (`preventDefault`, no action).
- **Editing with `asyncValidate`**: a Promise verdict is awaited. State `pendingEdits`, chip attributes `data-pending` and `aria-busy`, run id `edit:<tag id>`.
- **Stylesheet**: `--ti-focus-ring-alpha` (24%). The inline popup is placed with `anchor()` insets instead of a position area (Firefox, right-to-left). `dist/styles.css` ships without comments.

## Review fixes: limits, validation, controlled values

- **Tag limit.** With `replace-last` the input is never read-only or hidden. `readOnly` on the input and `data-max-reached` on the root now mean: `block`, limit reached, input empty. A draft left from before the limit stays editable.
- **Promise from `validate` without `asyncValidate`** rejects the tag (`invalid`, new message `notValidated`) instead of accepting it unchecked.
- **Asynchronous verdicts keep the entry order** (state `pendingOrder`). A rejection that puts the text back emits `onInputChange(text, "reject")`, a new reason.
- **`commit()` with `asyncValidate`** resolves after the running checks.
- **Controlled values.** Tags keep their ids while the parent hands back what `onChange` reported. An outside change drops stale selection, pending delete and editor, and clears the undo history.
- **Move buttons** render only with the `reorder` feature. `state.reorderable` is `false` without it. All tag buttons have `type="button"`.
- **Arrow keys on a tag** follow the computed direction (CSS `direction`, `dir="auto"`), like the input.
- **Other windows.** Mouse handling, the drag start and abort detection no longer use `instanceof` on DOM or error classes.
- **Speed.** The default key function remembers keys per tag object, plain ASCII labels fold on a fast path, and the exact-match scan for the create row uses the fold cache and is skipped for an empty query.
- **Stylesheet.** Font longhands instead of the invalid `font` shorthand, focus ring on a read-only field, plain-colour fallback without `light-dark()`, forced-colours cues for invalid and flash. `dist/styles.css` ships without comments and line breaks.
- **React 18.** Refs are typed with an own `{ current }` shape, so the sources type-check with the types of React 18 and 19.

## State reducer

Tests: `tests/core/state-reducer.test.ts` (pure, with a property test over hostile return values) and `tests/features/state-reducer.test.tsx` (the three recipes of `docs/how-to/state-reducer.md`, StrictMode, controlled value, undo, asynchronous verdicts).

- **New entry point `birka/state-reducer`** (budget 2.4 kB in `.size-limit.json`): the feature `stateReducer`, the enhancer `withStateReducer`, and the types `StateReducer`, `StateChanges`, `StateOverrides`, `Action`, `ActionType`, `MessageRef`.
- **New option `stateReducer?: (state, action, changes) => overrides`.** It does nothing without the feature, and development builds name the import. The base only passes the function on to `ReducerConfig.stateReducer` (40 bytes in `birka`, 50 in `birka/headless`).
- **Order.** The feature has `order: -1`, so it wraps every other feature and sees `UNDO`, `REDO`, `MOVE_TAG`, `VALIDATED` and `CANCEL_PENDING` with their results.
- **Overridable fields**: `tags`, `draft`, `open`, `activeIndex`, `error`. A returned `error` string becomes the `invalid` message with that text as `reason`.
- **Effects are rebuilt** when a field differs from the default: `add`, `remove`, `edit`, `reorder` and `change` follow the final tags (a veto fires none), value announcements carry the final labels, `inputChange`, `openChange` and `highlight` follow the final draft, list state and index, and the announcement of a replaced error is swapped. References to tags that are gone (selection, pending delete, flash, editor, focus) are dropped. With `history`, a vetoed change leaves no undo step and a change the reducer introduced is one step.
- **Guards.** A thrown error, a non-object result and invalid fields fall back to the default change with a development warning. Ids are made unique. The function receives copies, so writing into its arguments cannot reach the state.
- **Purity.** The reducer runs in the dispatch of an event, once per action, also under StrictMode. It is documented as pure, like a React reducer.
- **Types.** `ActionType` (`Action["type"]`) is new in `birka/core`. `birka` exports `Action`, `ActionType`, `MessageRef`, `StateReducer`, `StateChanges` and `StateOverrides` as types.
- **Internal.** `inputReason` and `openReason` are exported from `src/core/reducer.ts` for the enhancer. The feature warning maps a feature name to its entry point in kebab case.

## Fixes found by the real-site specs (`e2e/playground/`, `e2e/touch/`)

- **Drag starts on the pressed tag.** Until a tag captured the pointer, a fast move was reported by whatever tag lay under the pointer, and that tag was lifted while the pressed one was moved. The drag now keeps the element the pointer went down on (`Drag.el`) and uses it for the lift, the capture, the drop and Escape. Unit test in `tests/features/reorder.test.tsx`, browser test in `e2e/playground/reorder.spec.ts`.
- **Portal popup in WebKit.** A popup placed by script (top layer or container) landed at twice its offset in WebKit: the engine reports the box of an element with a `position-try-fallbacks` one frame late, and the script measures it. Such a popup now takes no part in CSS anchor positioning (`position-try-fallbacks: none`, `inset: auto`, `width: auto` for `[data-ti-popup][popover]` and `[data-ti-portal] [data-ti-popup]`). `e2e/playground/portal.spec.ts`.
- **Movable tags in Safari**: `-webkit-user-select: none` next to `user-select: none`, so a touch drag does not start a text selection.
- **Touch helper.** `e2e/support/touch.ts` dispatches the events of a gesture on the element the finger went down on, as implicit pointer capture does, instead of on the element under each point.
- **Stylesheet size**: 3.92 kB gzip of the 4,000 byte cap after these rules.
