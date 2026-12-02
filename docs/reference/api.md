# API reference

This page is the single source for the public API of birka: entry points, the tag type, every prop, every callback, the imperative handle and what the hook returns. Other pages link here instead of repeating defaults. Every default named here is a field of `DEFAULTS` in `src/core/config.ts`, which `birka/core` also exports. The values live in `src/core/defaults.ts`, one export each.

## Which entry points are there?

| Import | Content |
|---|---|
| `birka` | `TagsInput`, `Highlight`, `useTagsInput` and the public types. |
| `birka/headless` | `useTagsInput`, `useAsyncSuggestions`, `useLiveRegion` and the types. No component. |
| `birka/core` | Pure functions without React: matching, ranking, splitting, the commit pipeline, the reducer, the keymap, messages, `DEFAULTS`. |
| `birka/reorder`, `birka/history`, `birka/async-validate`, `birka/groups`, `birka/portal`, `birka/state-reducer` | Optional features: `reorder`, `history`, `asyncValidate`, `groups`, `portal`, `stateReducer`. Each is a `Feature` that you register with the `features` prop, see [optional features](#optional-features). |
| `birka/virtual` | `VirtualListbox` for lists of many thousand options, the `useVirtualList` hook and its pure helpers `layoutRows`, `windowRange`, `revealOffset`, `rowAt` and `rowsToRender`. See [long lists](#long-lists). |
| `birka/styles.css` | The optional default stylesheet. It is marked as a side effect in `package.json`. |
| `birka/locales/en`, `birka/locales/de`, `birka/locales/ru` | Complete message catalogs as the named exports `en`, `de` and `ru`: the base texts and the texts of every optional feature. |

The package is ESM only and ships its own types. English is the built-in default: the component carries the base texts, and each optional feature brings its own English texts when it is registered. `birka/locales/en` is only needed as a base for your own overrides. Pass a catalog through `messages`, see [messages](messages.md).

### What does `birka/core` export?

Values: `DEFAULTS`, `buildIds`, `buildOptions`, `createInitialState`, `decideKey`, `defaultMessages`, `defaultTransform`, `fold`, `formatMessage`, `isOpen`, `LruCache`, `createRequestGate`, `matchOption`, `mergeMessages`, `normalizeKey`, `rankTags`, `reduce`, `resolveRef`, `runPipeline`, `splitByDelimiters`, `toRows`, `toTag`, `toTags`. `defaultMessages` holds the base texts. All types of the core are exported as well. The core is the layer the hook is built on, and its signatures follow the source in `src/core`.

## What is a tag?

```ts
interface Tag<D = unknown> {
  id: string; // unique within the value, generated from the label if absent
  label: string; // shown text
  value?: string; // submitted value, defaults to label
  description?: string; // secondary text in the suggestion list, `title` of the tag
  group?: string; // id of the suggestion group, see grouped suggestions
  data?: D; // opaque payload for your code
  disabled?: boolean; // suggestion not selectable, tag not removable
  created?: boolean; // set by birka when the tag came from free text
}
type TagLike = string | Tag;
```

A string is shorthand for a tag whose `id` and `label` are that string. Ids are made unique inside a value (`foo`, `foo~2`). `onChange` returns `string[]` when you work with strings and `Tag[]` when you work with objects. A string output is `tag.value ?? tag.label`.

The output shape is taken, in this order, from `valueType`, from the first element of `value`, `defaultValue` or a static `suggestions` array, from async results that are tag objects (learned at run time), and otherwise it is `string`. `suggestions` is generic, so a function that returns tags makes `onChange` receive `Tag[]` in the types. With an empty initial value and a source that cannot be inferred, set `valueType="tag"`.

Duplicates are detected with `getKey(tag)`. The default key is `tag.value ?? tag.label`, folded the way matching folds text (case, diacritics). React keys are `tag.id`, never the index.

## Value and input text

| Prop | Type | Default | Notes |
|---|---|---|---|
| `value` | `string[] \| Tag[]` | none | Controlled value. |
| `defaultValue` | same | `[]` | Initial value when uncontrolled. Form reset restores it. |
| `onChange(next, detail)` | function | none | Fires once per committed change. `detail` is `{ reason, added?, removed? }` with `reason` one of `add`, `remove`, `paste`, `clear`, `edit`, `reset`, `reorder`, `undo`, `redo`. |
| `valueType` | `"string" \| "tag"` | inferred | Forces the shape of `onChange` output. |
| `inputValue`, `defaultInputValue` | `string` | `""` | Control or seed the draft text. |
| `onInputChange(text, reason)` | function | none | Reasons: `type`, `clear`, `commit`, `paste`, `reset`, and `reject` when a failed asynchronous check puts the text back. |

Switching `value` between controlled and uncontrolled logs a development warning, as native inputs do. A parent re-render with a new but equal `value` array keeps the draft and the focus. Ids of plain strings are derived from the labels, and they stay with their tags as long as the parent hands back what `onChange` reported, so equal strings (`allowDuplicates`) keep their identity while they are moved or edited. A `value` the component did not produce is an outside change: a selection, a tag marked for deletion or an open editor that pointed at a tag that is gone is dropped, and the undo history starts over.

## Suggestions

```ts
type SuggestionFn = (
  query: string,
  ctx: { signal: AbortSignal; selected: readonly Tag[] },
) => Promise<readonly TagLike[]> | readonly TagLike[];
suggestions?: readonly TagLike[] | SuggestionFn;
```

| Prop | Type | Default | Notes |
|---|---|---|---|
| `matchStrategy` | `"prefix" \| "word-prefix" \| "contains" \| "fuzzy" \| (query, label) => Match \| null` | `"word-prefix"` | See [how matching works](../explanation/how-it-works.md#how-are-suggestions-matched-and-ranked). A function receives the raw query and label. |
| `caseSensitive` | `boolean` | `false` | Disables case folding. |
| `ignoreDiacritics` | `boolean` | `true` | |
| `locale` | `string` | `"en"` for messages | Used for case folding and for plural rules of messages. It does not choose a catalog, pass `messages` for that. |
| `maxSuggestions` | `number` | `8` | Applies to static and async lists. The create row comes on top of it. With groups, the rows are shared between the groups, see [grouped suggestions](#grouped-suggestions). |
| `groups` | `(string \| { id, label? })[]` | none | Order and heading text of the groups. A string is id and label. |
| `getGroup` | `(tag) => string \| undefined` | `tag.group` | Group id of a suggestion. Keep the function identity stable. |
| `maxPerGroup` | `number` | `Infinity` | Options per group. Ungrouped options are not limited by it. |
| `debounceMs` | `number` | `150` | Only for a function source. |
| `minQueryLength` | `number` | `0` for arrays, `1` for functions | Shorter non-empty queries show no suggestions. |
| `showOnFocus` | `boolean` | `true` for arrays, `false` for functions, `true` when `recent` has entries | Focus opens the list with what an empty draft shows. Nothing to show means no popup. `openOnFocus` is the older name with the same meaning, and `showOnFocus` wins when both are set. |
| `recent` | `string[] \| Tag[]` | none | Recently used tags, newest first. Listed first for an empty draft, also with a function source, which is not called for it. See [recent tags](#recent-tags). |
| `maxRecent` | `number` | `5` | Recent tags listed at most. They count towards `maxSuggestions`. |
| `openOnType` | `boolean` | `true` | |
| `emptyQueryBehavior` | `"show-all" \| "show-none"` | `"show-all"` for arrays, `"show-none"` for functions | What an empty draft shows. With a function source, `"show-all"` needs `minQueryLength={0}`, otherwise the function is not called for an empty draft. |
| `filterAsyncResults` | `boolean` | `false` | Also run local matching on async results. Otherwise the results are trusted and only get highlight by substring. |
| `cacheSize` | `number` | `20` | LRU of results per folded query. `0` disables it. |
| `suggestionsKey` | `unknown` | none | Changing it clears the cache and refetches the current query. A new function identity does nothing, so an inline `async (q) => ...` is safe. |
| `loading` | `boolean` | internal | Overrides the pending state, which sets `aria-busy` on the list and `data-loading` on the root and shows the loading row in the popup. The popup also opens for an error and when nothing matches. |
| `hideSelected` | `boolean` | `true` | When `false`, selected options stay with `aria-selected="true"` and picking one removes the tag. Has no effect with `allowDuplicates`, which always shows them. |
| `closeOnSelect` | `boolean` | `true` | |
| `loop` | `boolean` | `true` | Arrow keys wrap around. |
| `onSuggestionsError(error)` | function | none | Abort errors are ignored. Others land here, and the popup shows `messages.error` in its status row. |

Static arrays are normalized once per array identity. Define them outside the component or with `useMemo`. Fuzzy matching looks at the first 2,000 candidates.

A function source receives the trimmed raw query (`Müller`), never the folded one. Results are shown only for the query they were fetched for: from the moment the query changes until results arrive, the list is empty and `aria-busy` and `data-loading` are set.

### Recent tags

`recent` is controlled: birka stores nothing. Keep the list yourself, for example from `onAdd`, see [show recent tags](../how-to/recent-tags.md). For an empty draft the list starts with the recent tags, then every other suggestion follows when `emptyQueryBehavior` is `"show-all"`. Recent tags are deduplicated by `getKey`, tags that are already selected are left out without using up `maxRecent`, and a recent tag is not repeated among the suggestions. They stay on top of [grouped suggestions](#grouped-suggestions) and belong to no group. A recent tag does not have to be one of the suggestions, and it is accepted with `allowCreate={false}`. As soon as the draft has text, only matches are listed. A recent option has `option.recent === true` and `data-recent`. When the list opens without a query, `messages.recentCount` is announced.

### Grouped suggestions

Grouping needs the `groups` feature from `birka/groups`, see [optional features](#optional-features). Without it the list is flat, and `groups`, `getGroup`, `maxPerGroup` and `tag.group` do nothing. A suggestion belongs to a group through `tag.group` or `getGroup`. With the feature, grouping is on as soon as one listed suggestion has a group. The list is then ordered like this: ungrouped suggestions first, then the groups named in `groups` in that order, then all other groups in the order they first appear in the source. This order does not change while the user types, only empty groups drop out. Matching and ranking work as without groups, and the ranking order is kept inside each group. The create row stays last and belongs to no group.

`maxPerGroup` cuts each group. `maxSuggestions` caps the whole list and is shared one row per group and round, in group order, so a long first group does not push later groups out. Each group has `count` (options listed) and `total` (options that matched before the limits). Headings are not options: arrow keys, `aria-activedescendant`, `aria-posinset` and `aria-setsize` only see options. The markup is in [accessibility](accessibility.md), a worked example in [group and enrich suggestions](../how-to/grouped-and-rich-suggestions.md).

### How is text folded for matching and duplicates?

Case is folded with `locale`. Diacritics are removed only on Latin and Greek letters, so `Café` equals `cafe`. Cyrillic (й, ё), kana, Hangul and Indic marks are kept: `мой` is not `мои` and `か` is not `が`. Greek final sigma folds to σ and `ß` to `ss`. Duplicate detection uses the same fold. There is no option to fold ё to е.

## Creating, limiting and validating tags

| Prop | Type | Default | Notes |
|---|---|---|---|
| `allowCreate` | `boolean` | `true` | Free text can become a tag. With `false`, this holds on every path (typing, paste, delimiters, `addOnBlur`, `add()` with a string): text is accepted only if it resolves to a known suggestion (for async sources the latest results). Otherwise it is rejected with `not-allowed` and `messages.notAllowed`. `Tag` objects always pass. |
| `showCreateOption` | `"auto" \| "always" \| "never"` | `"auto"` | `auto` shows the create row when no exact match exists and the text is not a duplicate. |
| `maxTags` | `number` | `Infinity` | |
| `maxTagsBehavior` | `"block" \| "replace-last"` | `"block"` | `block` makes the input read-only at the limit. `replace-last` swaps the last tag when one piece is added, and removes it only if the new piece is accepted. The input stays editable and visible with `replace-last`. With `block` it is read-only and the root has `data-max-reached` once the limit is reached and the input is empty. A draft left from before the limit (a tag was accepted asynchronously meanwhile) can still be edited or deleted. |
| `maxLength` | `number` | none | Per tag, counted in graphemes. |
| `minLength` | `number` | `1` | Per tag, in graphemes. |
| `allowDuplicates` | `boolean` | `false` | |
| `transform` | `(raw) => TagLike` | trim and collapse whitespace | Runs on typed and pasted text, not on suggestions. |
| `validate` | `(tag, { tags, signal }) => true \| string \| Promise<true \| string>` | none | A string is the error message. A Promise needs the `asyncValidate` feature, see [asynchronous validation](#how-does-asynchronous-validation-work). Without the feature a Promise is never awaited, so the tag is rejected with `messages.notValidated` and reason `invalid`, and development builds name the missing import. |
| `getKey` | `(tag) => string` | folded `value ?? label` | Duplicate key. |
| `addOnBlur` | `boolean` | `false` | The draft becomes a tag when focus leaves the component. |
| `editable` | `boolean` | `false` | Double click on a tag, or Enter or F2 on a focused tag, edits it. The `value` is re-derived from the new label, and an id derived from the label follows it. |
| `removeOnEmptyEdit` | `boolean` | `false` | Saving an empty edit removes the tag. |

The commit pipeline runs per piece in a fixed order: `transform`, empty check, length checks, duplicate check, `maxTags` check, `validate`, commit. A rejected piece does not stop the others. See [how it works](../explanation/how-it-works.md#what-happens-when-text-is-committed).

`onReject(raw, reason, { count })` reports `empty`, `duplicate`, `max`, `invalid`, `length` and `not-allowed`. At most 20 events (`DEFAULTS.maxRejectEvents`) are emitted per commit. The rest are aggregated per reason into one event with `raw: ''` and `count` set. Paste overflow beyond `maxPasteItems` counts as `max`. A rejected single piece stays in the input, the root gets `data-invalid`, the input gets `aria-invalid="true"` and `aria-describedby` points at the error text. The error clears on the next edit.

## Delimiters and paste

| Prop | Type | Default | Notes |
|---|---|---|---|
| `delimiters` | `string[]` | `["Enter", ","]` | `"Enter"` and `"Tab"` name keys. Any other entry is a character that commits while typing and also splits pasted text. With `"Tab"` and a non-empty draft, Tab accepts the highlighted option if one is highlighted, otherwise commits the draft. |
| `pasteBehavior` | `"split" \| "insert"` | `"split"` | With `split`, newlines and tabs always split as well. |
| `maxPasteItems` | `number` | `500` | Further pieces are reported one by one through `onReject(piece, "max")`. |
| `pasteQuote` | `boolean \| string` | `false` | With `true` or a quote character, a pasted piece that starts with the quote runs to the closing quote: `"a, b", c` gives `a, b` and `c`. A doubled quote inside is a literal quote. `true` means `"`. See [quoted pieces](../how-to/paste-and-delimiters.md#how-do-i-keep-commas-inside-a-pasted-piece). |

A paste commits as one batch: one `onChange`, one announcement. The draft is prepended to the pasted pieces and consumed with them. Delimiter characters that arrive through `input` events (mobile keyboards) also split. Tab is only a delimiter if you list it.

## Behaviour props

| Prop | Type | Default |
|---|---|---|
| `backspaceRemovesImmediately` | `boolean` | `false`: the first Backspace selects the last tag, the second removes it |
| `tabBehavior` | `"leave" \| "accept"` | `"leave"`: Tab moves focus. `"accept"` selects a highlighted option first |
| `copyJoin` | `string` | `", "` |

The full key map is in [keyboard](keyboard.md).

## Optional features

Reordering, undo, asynchronous validation, grouped suggestions, the popup portal and the state reducer ship as separate entry points. Importing one and listing it in `features` is what adds it to your bundle, so the base import does not grow. The props below do nothing until the feature is registered, and development builds log a hint when a prop has no feature. Define the `features` array outside the component, or memoise it.

```tsx
import { TagsInput } from "birka";
import { reorder } from "birka/reorder";
import { history } from "birka/history";
import { asyncValidate } from "birka/async-validate";

import { groups } from "birka/groups";
import { portal } from "birka/portal";

const features = [reorder, history, asyncValidate, groups, portal];

<TagsInput aria-label="Tags" features={features} reorderable history validate={checkOnServer} portal />
```

| Prop | Type | Default | Feature | Notes |
|---|---|---|---|---|
| `features` | `Feature[]` | none | | Registered features. The order does not matter. |
| `reorderable` | `boolean` | `false` | `reorder` | Tags can be moved by pointer drag and by Alt+Arrow. Ignored while `disabled` or `readOnly`. |
| `onReorder(tag, { from, to, tags })` | function | none | `reorder` | Fires once per move, before `onChange`. |
| `moveButtons` | `boolean` | `false` | `reorder` | Component only. Buttons on each tag that move it one place: the single-pointer alternative to dragging. Not rendered without the feature, and `state.reorderable` is `false` then. |
| `history` | `boolean` | `false` | `history` | Ctrl or Cmd+Z undoes tag changes, Ctrl or Cmd+Shift+Z or Ctrl+Y redoes them. |
| `historyLimit` | `number` | `100` | `history` | Number of undo steps kept. |
| `groups`, `getGroup`, `maxPerGroup` | see [suggestions](#grouped-suggestions) | | `groups` | Group headings in the list. `tag.group` is read with the feature only. |
| `portal` | see [popup in a portal](#popup-in-a-portal) | none | `portal` | Component only. |
| `stateReducer(state, action, changes)` | function | none | `stateReducer` | Has the last word on every state change, see [the state reducer](#how-does-the-state-reducer-work). |

Each entry also exports the pure part for custom builds and tests: `birka/reorder` has `moveTag`, `nearestIndex`, `resolveTarget` and the reducer enhancer `withReorder`, `birka/history` has `withHistory`, `birka/async-validate` has `withAsyncValidate` and `wrapValidate`, `birka/groups` has `groupOptions`, `arrangeGroups`, `toSections` and the group prop getters, and `birka/state-reducer` has `withStateReducer`. `splitByDelimiters` in `birka/core` takes a `quote` option.

### How does reordering work?

A drag starts after the pointer has moved 4 px (`DEFAULTS.dragThresholdPx`), so a click still selects. The dragged tag follows the pointer, the nearest tag gets `data-drop-target`, and the move happens on release. Pointer events cover mouse, pen and touch. The nearest tag is found from geometry, so wrapped rows and right-to-left text work without special cases. Escape or a cancelled pointer ends the drag without a move. The remove button and an open edit field do not start drags.

The keyboard moves the focused tag: Alt+ArrowLeft and Alt+ArrowRight move it one place (the keys flip in right-to-left text, so the tag follows the key), Alt+Home and Alt+End move it to an end. The tag keeps focus and the live region says "b moved to position 1 of 3." At an edge it says "b is already first." instead. Every tag points at a hidden instruction through `aria-describedby` and lists its shortcuts in `aria-keyshortcuts`. `moveButtons` (or `getMoveProps(tag, "earlier" | "later")` in the hook) is the alternative for people who use neither drag nor keyboard shortcuts.

A move is one change: `onChange` receives the new order with `detail.reason` `"reorder"`, and the hidden inputs follow the new order. Disabled tags can be moved: `disabled` on a tag only means it cannot be removed.

### How does undo work?

Every committed change is one history step: an add, a paste (one step for the whole batch), a removal, an edit, a clear and a reorder. Undo and redo call `onChange` with `detail.reason` `"undo"` or `"redo"`, and `added` and `removed` describe the difference. They are announced ("Undone. 2 tags.", "Nothing to undo.") and focus returns to the input. A step that leads to the tags that are already shown is skipped, so `onChange` fires only when the tags change. Such steps arise when a `stateReducer` answers an undo or a redo with other tags.

While the input holds a draft, Ctrl or Cmd+Z stays with the text field, so typing keeps its native undo. A form reset clears the history. History tracks the changes made through the component. In controlled mode the parent applies the result of an undo like any other `onChange`. Undo never takes back a change the owner of a controlled `value` made: such a change clears the history.

### How does asynchronous validation work?

`validate` may return a Promise that resolves to `true` or an error string. The tag appears as a pending chip (`data-pending`, `aria-busy="true"`, a cancel button) while it waits. It is not part of the value, the hidden inputs or `onChange` until the check passes, and it counts towards duplicates and `maxTags` from the start.

- **Accepted.** The tag is added as if it had passed synchronously, at the place it was entered: several pending tags end up in the order they were typed or pasted, whatever order the verdicts arrive in. `onChange` and `onAdd` fire once, and the popup and the draft are left alone.
- **Rejected.** The reason is shown and announced as "{label} was not added: {reason}", `onReject` fires with reason `invalid`, and the text returns to the input if the input is empty. A thrown error counts as a rejection with its message.
- **Cancelled.** The cancel button, `clear()`, a form reset and unmount abort the `signal` passed to `validate`. A verdict that arrives later is ignored, so a late response never changes the value.

`validate` receives `{ tags, signal }`. Pass `signal` to `fetch` so the request stops. `handle.validateAsync()` awaits every verdict for the current tags and returns a `ValidationReport`. An edit of an existing tag (`editable`) is checked the same way: the tag keeps its old label and is marked with `data-pending` and `aria-busy="true"` until the verdict arrives. `true` saves the new label with the events of a plain edit. An error string keeps the old label, shows `messages.editRejected` and fires `onReject` with reason `invalid`. Editing the tag again, removing it, `clear()`, a form reset and unmount abort the running check.

### How does the state reducer work?

Every interaction is an action that the reducer of birka turns into a state change. With the `stateReducer` feature from `birka/state-reducer`, your function sees each of these changes before it is applied and returns the one that counts. The idea is the `stateReducer` of Downshift, with the action as its own argument.

```tsx
import { TagsInput, type StateReducer } from "birka";
import { stateReducer } from "birka/state-reducer";

const features = [stateReducer];

const keepOpen: StateReducer = (state, action, changes) =>
  action.type === "SELECT_OPTION" ? { ...changes, open: true } : changes;

<TagsInput aria-label="Tags" features={features} stateReducer={keepOpen} />
```

```ts
type StateReducer = (state: StateChanges, action: Action, changes: StateChanges) => StateOverrides;

interface StateChanges {
  tags: readonly Tag[]; // always tag objects, also when the value is a string array
  draft: string; // the text in the input
  open: boolean; // the list is asked to be open
  activeIndex: number | null; // index of the highlighted option in the list
  error: MessageRef | null; // the validation message, as { key, params } of the catalog
}

interface StateOverrides {
  tags?: readonly (string | Tag)[];
  draft?: string;
  open?: boolean;
  activeIndex?: number | null;
  error?: MessageRef | string | null; // a string is shown and announced as it is
}
```

`state` is the state before the action, `changes` is what birka would do. Return `changes`, or a copy with other values. A field you leave out keeps its default. To veto a change, hand back the value of `state`: `{ ...changes, tags: state.tags }`.

The function runs like a reducer of React: it must be pure. It gets copies, returns data and does nothing else: no `setState`, no request, no logging you rely on. Do such things in `onChange` and the other callbacks. birka calls it once per action, also under StrictMode, and always the function of the latest render, so it may read props and state of your component.

The events follow what you return, so callbacks and screen readers never hear about a change that did not happen:

- **Tags.** `onAdd` and `onRemove` fire for the tags that really came or went, `onChange` once with the final list, and not at all when the list is the one of `state`. A tag you rewrite keeps its `source`. A tag the default change did not contain has the source `api`. The announcement names the final labels. Selection, focus and an open editor let go of a tag that is gone, and with `history` a change you introduce is one undo step.
- **Draft, list and highlight.** `onInputChange`, `onOpenChange` and `onHighlightChange` fire when the final value differs from the one before the action.
- **Error.** Your text replaces the default one below the field and in the live region. `null` removes both.

Invalid values are ignored field by field and the default is used, with a warning in development: `tags` that is not an array of strings or of objects with a non-empty `label`, a `draft` that is not a string, an `open` that is not a boolean, an `activeIndex` that is not an index of the current list, an `error` of another kind, and a result that is not an object. The same holds for a reducer that throws. Ids are made unique, and a closed list has no highlighted option. Limits, `transform` and `validate` do not run again on the tags you return: the reducer has the last word.

`action.type` is one of the names below, and `ActionType` is their union. The other fields of an action are typed per name (`Action`).

| Action | Fields | Dispatched when |
|---|---|---|
| `INPUT` | `text`, `literal?` | The text in the input changed. |
| `COMPOSE_START`, `COMPOSE_END` | | An IME composition starts or ends. |
| `OPEN`, `CLOSE` | `reason`, `highlight` (`OPEN`) | The list is asked to open or close. |
| `MOVE_ACTIVE` | `move` | An arrow key, Home, End, PageUp or PageDown moves the highlight. |
| `SET_ACTIVE` | `index` | The pointer highlights an option. |
| `SELECT_ACTIVE` | | Enter or Tab accepts the highlighted option. |
| `SELECT_OPTION` | `index` | An option is clicked or tapped. |
| `COMMIT_DRAFT` | | The draft becomes a tag: Enter, a delimiter, `addOnBlur`, `commit()`. |
| `COMMIT_MANY` | `texts`, `source` | A paste, a split draft or `add()`. |
| `CLEAR_DRAFT` | | Escape or `clearInput()` empties the draft. |
| `REMOVE` | `id`, `source` | One tag is removed. |
| `REMOVE_SELECTED` | | The selected tags are removed. |
| `BACKSPACE_EMPTY` | | Backspace in an empty input. |
| `CLEAR` | | `clear()`. |
| `FOCUS_CHIP`, `FOCUS_INPUT`, `FOCUS_CHANGED`, `BLUR` | `target`, `focus` | Focus moves between the tags and the input, or leaves the component. |
| `SELECT_CHIPS`, `EXTEND_SELECTION` | `mode`, `id?`, `direction` | Tags are selected. |
| `COPY_SELECTION` | `cut` | Copy or cut of the selected tags. |
| `EDIT_START`, `EDIT_CHANGE`, `EDIT_COMMIT`, `EDIT_CANCEL` | `id`, `text`, `refocus` | A tag is edited (`editable`). |
| `CLEAR_FLASH` | | The highlight of a duplicate ends. |
| `MOVE_TAG` | `id`, `to` | A tag is moved (`reorder`). |
| `UNDO`, `REDO` | | Undo and redo (`history`). |
| `VALIDATED`, `CANCEL_PENDING` | `id`, `verdict` | An asynchronous check settled or was cancelled (`asyncValidate`). A pending tag enters `changes.tags` with `VALIDATED`. |
| `RESET` | `tags` | A form reset. |
| `SYNC` | `tags` | Tags are set from outside without events. |

Worked examples are in [change behaviour with a state reducer](../how-to/state-reducer.md).

## State, form and accessibility props

| Prop | Type | Default | Notes |
|---|---|---|---|
| `disabled` | `boolean` | `false` | Also removes the hidden inputs and the validity input. |
| `readOnly` | `boolean` | `false` | Tags stay focusable and copyable, no add, remove or selection, no popup. Hidden inputs stay. |
| `required` | `boolean` | `false` | Sets `aria-required` and a custom validity on the text input while there is no tag, with the `required` message. Not validated while `disabled` or `readOnly`, as with native inputs. |
| `invalid` | `boolean` | `false` | Sets `aria-invalid` and `data-invalid`. |
| `name` | `string` | none | Name of the hidden inputs. The visible input has no name. |
| `form` | `string` | none | Id of a form elsewhere in the document. Forwarded to the hidden inputs and the text input, so submit, validation, reset and Enter work as inside the form. |
| `serialize` | `"multiple" \| "json" \| "csv"` | `"multiple"` | One hidden input per tag, or one with a JSON array or comma-joined values. |
| `id` | `string` | from `useId` | Base id of the root. Other ids derive from it: the input is `{id}-input`, the list `{id}-listbox`. |
| `placeholder` | `string` | none | Shown only while there are no tags. |
| `dir` | `"ltr" \| "rtl" \| "auto"` | inherited | Set on the root. `"auto"` also sets `dir="auto"` on the input. |
| `aria-label`, `aria-labelledby`, `aria-describedby` | `string` | none | The input needs a name: one of these, or the `label` prop of the component. The listbox reuses `aria-label` as its name. Without any of them, development builds log a `console.warn`. |
| `messages` | `PartialMessages` | English | Merged over the English catalog. See [messages](messages.md). |

Further props are not forwarded to the DOM. `className`, `style`, `autoFocus`, `label`, `classNames`, `showGroupCounts`, `portal`, `listbox` and the render props exist on the component only. Form details are in [use birka in forms](../how-to/forms.md).

## Component props, slots and render props

```ts
type Slot = "root" | "label" | "field" | "tags" | "tag" | "input" | "listbox" | "option" | "error";

label?: ReactNode; // visible <label> for the input
className?: string; // on the root
style?: CSSProperties; // on the root
autoFocus?: boolean;
classNames?: Partial<Record<Slot, string>>; // added to the matching element
renderTag?: (tag: Tag, ctx: ChipRenderContext) => ReactNode;
renderSuggestion?: (option: Option, ctx: SuggestionRenderContext) => ReactNode;
renderIcon?: (tag: Tag, ctx: { slot: "suggestion" | "tag" }) => ReactNode;
renderGroupHeading?: (group: SuggestionGroup, ctx: { countText: string }) => ReactNode;
renderEmpty?: (ctx: { query: string; text: string }) => ReactNode;
renderLoading?: (ctx: { query: string; text: string }) => ReactNode;
showGroupCounts?: boolean; // default false
portal?: boolean | Element | DocumentFragment | (() => Element | DocumentFragment | null) | { container: ... };
listbox?: ComponentType<ListboxProps>; // for example VirtualListbox from birka/virtual
```

| Context | Fields |
|---|---|
| `ChipRenderContext` | `index`, `selected`, `editing`, `remove()`, `icon`, `props` |
| `SuggestionRenderContext` | `active`, `selected`, `highlight`, `query`, `icon`, `group`, `props` |

`renderTag` replaces the whole `<li>` of a tag, so spread `ctx.props` onto it, or keyboard handling and ARIA wiring are lost. `renderSuggestion` returns the content of the option. birka renders the `<li role="option">` with its props around it, and `classNames.option` applies to that `<li>`. `highlight` is the label with `<mark data-match>` around matched ranges, also available as the exported `Highlight` component. `Option` is `{ key, kind: "suggestion" | "create", tag, match, selected, group?, recent? }`, and `SuggestionGroup` is `{ id, label, count, total }`. The create row goes through `renderSuggestion` too, with `kind: "create"`. Parts are not replaceable through a `slots` prop, build your own markup with the hook instead.

### What do the render props for suggestions do?

| Prop | Renders | Accessible name |
|---|---|---|
| none | Icon, label with highlight, description | The option is named by its label. The description is hidden from the name and attached with `aria-describedby`. |
| `renderSuggestion` | The content of the option | The name is the rendered content. birka adds no `aria-label` and no description. Mark decoration with `aria-hidden`. |
| `renderIcon` | An icon or avatar before the label, in the suggestion and in the tag | None. The wrapper `data-ti-icon` is `aria-hidden`. Return `null` for no icon. |
| `renderGroupHeading` | The content of a group heading | The group is named by `group.label` through `aria-label`. |
| `renderEmpty`, `renderLoading` | The content of the popup status row | None. The row is `aria-hidden` and the live region announces `messages.noResults` and `messages.loading`. Do not put controls into it. |

`showGroupCounts` adds `ctx.countText` to the default heading and to the name of the group: `messages.groupCount` ("3 suggestions"), or `messages.groupCountLimited` ("3 of 12") when a limit cut the group. All render props return React nodes. birka has no HTML string input and never uses `dangerouslySetInnerHTML`, so markup in labels, descriptions and group names is shown as text. Labels, descriptions and group labels are cut with an ellipsis by the default stylesheet and get the full text as `title` while they are cut.

A tag made from a suggestion is the suggestion's tag object: `id`, `label`, `value`, `description`, `group` and `data` are kept, the hidden input submits `value ?? label`, and `renderIcon` receives the same object in both places.

### Popup in a portal

`portal` needs the `portal` feature from `birka/portal`, see [optional features](#optional-features). Without the prop, or without the feature, the popup is a child of the component, placed by the stylesheet. Use `portal` when an ancestor clips it (`overflow`), or moves it (`transform`, `filter`).

| `portal` | What happens |
|---|---|
| `true` | The popup is shown in the browser's top layer with the Popover API (`popover="manual"`). It stays where it is in the DOM, so ids, inherited CSS variables and focus handling do not change. Without the Popover API it falls back to a container at the end of the document or shadow root. |
| an element, a `ShadowRoot`, a function that returns one, or `{ container }` | The popup is rendered into that container with a React portal, inside a `data-ti-portal` element that carries the resolved `--ti-*` variables, `color-scheme`, direction and font of the component. A function may return `null` until the container exists. |

In both cases the popup is placed by script: as wide as the field, below it, flipped above when it does not fit below, shifted to stay in the viewport, with `data-side="bottom|top"`. It follows scrolling and resizing. `DEFAULTS.popupGap` and `DEFAULTS.popupViewportPadding` are 4 pixels. A click in the popup does not blur the field, and focus inside the popup counts as inside the component for `onBlur`. The input keeps `aria-controls` and `aria-activedescendant`, there is no `aria-owns`. Id references do not cross a shadow boundary, so the container must be in the same document or shadow tree as the input. Development builds warn otherwise. On the server and in the first client render the popup is rendered in place. See [put the popup into a portal](../how-to/popup-portal.md).

### Long lists

```tsx
import { VirtualListbox } from "birka/virtual";

<TagsInput suggestions={fiftyThousand} maxSuggestions={Infinity} listbox={VirtualListbox} />;
```

`listbox` replaces the list of the popup. The listbox is the element that scrolls. `VirtualListbox` puts the rows into an inner list (`data-ti-virtual`, presentational) whose padding stands for the rows it leaves out. It renders the rows around the visible area (`DEFAULTS.virtualOverscan`, 6 rows on each side) plus the active option, through the regular listbox, so options, group headings and render props stay the same. Row heights are measured and may differ. Every option keeps `aria-posinset` and `aria-setsize` for the whole list. The active option is always rendered, so `aria-activedescendant` never points at a missing element: a key press scrolls it into view in the same render, and when the list is scrolled away from it, it stays in the DOM out of flow (`data-ti-pinned`). The keys are the ones in [keyboard](keyboard.md). A new query scrolls back to the start. Nothing is rendered while the list is closed, also on the server. `maxSuggestions` still applies, so raise it.

`useVirtualList({ rows, activeRow, scrollElement or getScrollElement, getRowElements?, enabled?, estimateSize?, overscan?, resetKey? })` is the hook behind it, for your own markup. `rows` are descriptors `{ key, kind?, size? }`, so headings and options can be windowed together, and `state.rows` of `useTagsInput` fits as it is. It returns `items` (`{ index, row, ref, style }`), `listRef`, `listStyle` and `total`. `listStyle` is padding, so put `listRef` and `listStyle` on an element inside the one that scrolls, not on the scroll container itself. It also sets `transition-property: none`, because the padding has to apply in the same frame. Rows must not have margins, use padding. See [show very long lists](../how-to/long-lists.md).

## Callbacks

| Callback | Signature | Fires |
|---|---|---|
| `onChange` | `(next, detail)` | Any committed value change. Batched changes (paste, clear, remove of several tags) fire it once. |
| `onAdd` | `(tag, { source })` | Per added tag. Sources: `typed`, `suggestion`, `paste`, `create`, `api`. |
| `onRemove` | `(tag, { source })` | Per removed tag. Sources: `backspace`, `delete`, `button`, `clear`, `edit`, `api`. `button` also covers picking a selected option with `hideSelected={false}`. `api` also covers the tag swapped out by `replace-last`. |
| `onEdit` | `(previous, next)` | A tag edit was saved. Fires before `onChange` with reason `edit`. |
| `onReorder` | `(tag, { from, to, tags })` | With the `reorder` feature: a tag was moved. Fires before `onChange` with reason `reorder`. |
| `onInputChange` | `(text, reason)` | The draft changed. |
| `onOpenChange` | `(open, reason)` | Reasons: `type`, `arrow`, `focus`, `blur`, `escape`, `select`, `max`. |
| `onHighlightChange` | `(option \| null)` | The active descendant moved. |
| `onReject` | `(raw, reason)` | A piece was not accepted. |
| `onDuplicate` | `(tag, existing)` | A duplicate was rejected. The default feedback (message, `data-flash` on the existing tag for 600 ms) still happens. |
| `onSuggestionsError` | `(error)` | See [suggestions](#suggestions). |
| `onFocus`, `onBlur` | `()` | Focus entered or left the whole component. Moving between tag, input and list does not fire them. |

## Imperative handle

Pass a `ref` to `TagsInput`, or use `api.handle` from the hook.

| Method | Returns | Notes |
|---|---|---|
| `focus()`, `blur()` | | Act on the input. |
| `clearInput()` | | Clears the draft. |
| `commit()` | `Promise<boolean>` | Runs the draft through the commit pipeline. Resolves to `true` when no draft is left. With the `asyncValidate` feature it resolves after the running checks have settled, and to `false` when one of them put the text back. |
| `validate()` | `{ valid, errors }` | Runs `validate` on all current tags, synchronously. `errors` is `{ tag, message }[]`. |
| `validateAsync()` | `Promise<{ valid, errors }>` | With the `asyncValidate` feature: awaits Promise verdicts. |
| `add(tag)` | | Source `api`. A `Tag` object passes through unchanged (id, value, data). A string goes through `transform`. The draft is kept. |
| `remove(id)` | | Removes the tag with that id, source `api`. |
| `clear()` | | Removes all tags. |

## What does the hook return?

`useTagsInput(options)` takes the same options as the component (without the component-only props) and returns:

- `state`: `tags`, `draft`, `open`, `options`, `rows`, `popupStatus` (`"loading"`, `"error"`, `"empty"` or `null`), `activeIndex`, `isLoading`, `error` (validation text or `null`), `popupStatusText`, `limitText`, `maxReached`, `selection` (ids), `pending` (tags being validated), `reorderable`, `editingId`, `status` (the live region text).
- Prop getters: `getRootProps()`, `getLabelProps()`, `getTagListProps()`, `getTagProps(tag)`, `getRemoveProps(tag)`, `getEditInputProps(tag)`, `getInputProps()`, `getListboxProps()`, `getOptionProps(option, index, parts?)`, `getErrorProps()`, `getStatusProps()`, `getPopupProps()`, `getPopupStatusProps()`, `getLimitProps()`, `getMoveProps(tag, direction)`, `getReorderHintProps()`, `getPendingProps(tag)`, `getCancelPendingProps(tag)`.
- `hiddenInputs`: `{ name, value, form }[]` to render as `type="hidden"`. The `required` validity lives on the element that gets `getInputProps()`, so there is nothing else to render for it.
- `handle`, `removeTag(tag)`, `ids`, `features` (the registered ones), and `t(key, params)` to format a message.
- Group markup comes from `birka/groups`: `getGroupProps(api, group, { heading?, count? })`, `getGroupHeadingProps()`, `getGroupLabelProps(api, group)`, `getGroupCountProps(api, group)` and `groupCountText(api, group)`, where `api` is what the hook returned.

`state.rows` is the list to render: `{ kind: "heading", key, group }` and `{ kind: "option", key, option, index, group }` in display order (`SuggestionRow`). `index` is the position in `state.options`, which `getOptionProps` and the keyboard use. The list is flat, so a virtualiser can window it by index. Heading rows only exist with the `groups` feature. `toSections(rows)` from `birka/groups` splits all rows or a window of them into runs for nested markup: one `role="group"` element per run with a group, with `heading: false` when the window starts inside a group. Pass that flag to `getGroupProps`, which then names the group with `aria-label` instead of pointing at a heading that is not rendered. With `parts.description`, `getOptionProps` adds `aria-describedby` for an element with the id `ids.optionDescription(index)`.

The component is built from the hook and nothing else, so anything it does your own markup can do. `useAsyncSuggestions` and `useLiveRegion` are the two smaller hooks it uses, exported for custom builds.
