# Change behaviour with a state reducer

This page shows how to change what an interaction does: refuse a tag, rewrite it, or keep the list open. The tool is the optional `stateReducer` feature. It is a separate entry point, so it costs nothing until you import it.

## When do I need a state reducer?

Use a prop when one fits: `transform` rewrites typed text, `validate` refuses a tag, `closeOnSelect` keeps the list open, `allowDuplicates` and `getKey` decide what a duplicate is. Use a state reducer when the rule depends on the action, on the state before it, or on several of these at once.

## How do I set it up?

Register the feature and pass your function. It receives the state before the action, the action, and the changes birka would make. It returns the changes that count.

```tsx
import { TagsInput, type StateReducer } from "birka";
import { stateReducer } from "birka/state-reducer";

const features = [stateReducer];

const reducer: StateReducer = (state, action, changes) => changes;

<TagsInput aria-label="Tags" features={features} stateReducer={reducer} />
```

The function must be pure: it returns data and does nothing else. Keep requests, logging and `setState` in `onChange` and the other callbacks. The fields, the actions and the rules for invalid values are in the [API reference](../reference/api.md#how-does-the-state-reducer-work).

## How do I block duplicates with my own rule and message?

Switch the built-in check off with `allowDuplicates`, compare the tags your way and keep the first of each. When the list does not grow, the typed text stays in the input. The `error` string is shown below the field and announced.

```tsx
import type { StateReducer, Tag } from "birka";

const key = (tag: Tag) => tag.label.trim().toLowerCase();

const blockDuplicates: StateReducer = (state, _action, changes) => {
  const seen = new Set<string>();
  const tags: Tag[] = [];
  const twins: Tag[] = [];
  for (const tag of changes.tags) {
    (seen.has(key(tag)) ? twins : tags).push(tag);
    seen.add(key(tag));
  }
  if (twins.length === 0) return changes;
  return {
    ...changes,
    tags,
    draft: tags.length === state.tags.length ? state.draft : changes.draft,
    error: `${twins.map((tag) => tag.label).join(", ")}: already on the list, in any spelling.`,
  };
};

<TagsInput aria-label="Tags" features={features} allowDuplicates stateReducer={blockDuplicates} />
```

Typing `REACT` next to the tag `React` leaves the value alone: no `onChange`, no `onAdd`, and the message "REACT: already on the list, in any spelling." A paste keeps its other pieces and reports them as one change.

If you only want another text for the built-in check, keep `allowDuplicates` off and replace the message:

```tsx
const ownMessage: StateReducer = (_state, _action, changes) =>
  changes.error?.key === "duplicate"
    ? { ...changes, error: `${changes.error.params.label} is taken.` }
    : changes;
```

## How do I turn every tag into upper case?

Return the tags with other labels. Keep the tag object when nothing changes, and keep its `id`.

```tsx
const upperCase: StateReducer = (_state, _action, changes) => ({
  ...changes,
  tags: changes.tags.map((tag) => {
    const label = tag.label.toUpperCase();
    return label === tag.label ? tag : { ...tag, label };
  }),
});
```

This covers every way a tag gets in: typed text, a paste, a suggestion, an edit, `add()` and an undo. `onChange`, `onAdd` and the announcement carry the upper case label. `transform` is the shorter tool when only typed and pasted text matters, since it does not touch suggestions.

## How do I keep the list open after a selection?

Override `open` for the two selecting actions, and keep the highlight where it was.

```tsx
const keepOpen: StateReducer = (state, action, changes) =>
  action.type === "SELECT_ACTIVE" || action.type === "SELECT_OPTION"
    ? { ...changes, open: true, activeIndex: state.activeIndex }
    : changes;
```

`SELECT_ACTIVE` is Enter on the highlighted option, `SELECT_OPTION` is a click or tap. Drop one of them to keep the list open for one kind of input only. `onOpenChange` does not report a close, because none happened. For every selection alike, `closeOnSelect={false}` does the same without a reducer.

## What should I keep in mind?

- A veto is the value of `state`: `{ ...changes, tags: state.tags }`.
- With the `asyncValidate` feature, a tag enters `changes.tags` when its check passes, with the action `VALIDATED`.
- Limits and `validate` do not run again on the tags you return.
