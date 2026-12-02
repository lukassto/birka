# Reorder tags and undo changes

This page shows how to let people drag tags into a new order and how to undo and redo tag changes. Both are optional features: they are separate entry points, so they cost nothing until you import them.

## How do I make tags movable?

Register the `reorder` feature and set `reorderable`.

```tsx
import { TagsInput } from "birka";
import { reorder } from "birka/reorder";

const features = [reorder];

<TagsInput
  aria-label="Priorities"
  features={features}
  reorderable
  moveButtons
  defaultValue={["Design", "Build", "Ship"]}
  onReorder={(tag, { from, to }) => log(`${tag.label}: ${from} to ${to}`)}
/>
```

Three ways move a tag, and each works on its own:

- **Drag.** Press a tag, move the pointer a few pixels and release over the place you want. Mouse, pen and touch work. Escape cancels.
- **Keyboard.** On a focused tag, Alt+ArrowLeft and Alt+ArrowRight move it one place, Alt+Home and Alt+End move it to an end. The keys follow the screen in right-to-left text.
- **Buttons.** `moveButtons` shows a button before and after each tag. They are the alternative for people who cannot drag and do not use shortcuts, as WCAG 2.5.7 asks.

The moved tag keeps focus, and screen readers hear "Design moved to position 2 of 3." `onChange` receives the new order with `detail.reason` set to `"reorder"`, and the form submits the hidden inputs in the new order. In your own markup, use `getMoveProps` and the other getters listed in the [API reference](../reference/api.md#how-does-reordering-work).

## How do I undo and redo?

Register the `history` feature and set `history`.

```tsx
import { history } from "birka/history";

const features = [history];

<TagsInput aria-label="Tags" features={features} history historyLimit={50} />
```

Ctrl or Cmd+Z undoes the last change, Ctrl or Cmd+Shift+Z or Ctrl+Y redoes it. A paste is one step. While the field holds typed text, the keys stay with the text field. Each undo is announced, and `onChange` reports it with `detail.reason` set to `"undo"` or `"redo"`. In a controlled input, apply the new value in `onChange` as usual.

You can register several features together, in any order: `features={[reorder, history, asyncValidate]}`. Keep the array outside the component or memoise it.
