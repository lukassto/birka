# Keyboard

This page lists what every key does in birka. Focus stays on the input for the combobox part and uses `aria-activedescendant` for the suggestion list. Tags form a separate group with a roving tabindex: the focused tag, or the last one, is the only tag in the Tab order, so the group is one Tab stop plus the input.

Keys are ignored while an IME composition is active, see [IME](../explanation/how-it-works.md#how-does-it-behave-under-ime-composition).

## Input, list closed

| Key | Action |
|---|---|
| Printable | Insert, and open the list if `openOnType`. The list shows only when there are options. |
| ArrowDown | Open the list, highlight the first option. Alt+ArrowDown opens without highlight. |
| ArrowUp | Open the list, highlight the last option. |
| Enter | With `"Enter"` in `delimiters` and a non-empty draft: commit the draft and do not submit the form. Otherwise the browser acts, so an empty draft submits the form. |
| Delimiter character | Commit the draft. With an empty draft the key is swallowed. |
| Tab | Moves focus on. With `"Tab"` in `delimiters` and a non-empty draft it commits the draft and stays. |
| Backspace at caret 0, empty draft | First press selects the last tag and announces it. Second press removes it. `backspaceRemovesImmediately` makes it one press. |
| ArrowLeft at caret 0 (ArrowRight in RTL) | Move focus to the last tag. |
| Escape | Clear the draft. With an empty draft the browser acts. Never clears tags. |
| Ctrl or Cmd+A, empty draft, tags exist | Select all tags. Backspace or Delete then removes them in one `onChange`. With a draft, native select all. |
| Backspace, Delete with selected tags, empty draft | Remove the selected tags. |
| Ctrl or Cmd+Z, empty draft | With `history`: undo the last tag change. Ctrl or Cmd+Shift+Z or Ctrl+Y redoes. With a draft the text field keeps its own undo. |
| Ctrl or Cmd+V | Paste handling, see [paste and delimiters](../how-to/paste-and-delimiters.md). |

## Input, list open

| Key | Action |
|---|---|
| ArrowDown, ArrowUp | Move the highlight, wrap around when `loop`, skip disabled options and group headings. |
| PageDown, PageUp | Move the highlight by 10. |
| Ctrl or Cmd+Home, Ctrl or Cmd+End | First or last option. Plain Home and End stay in the text field. |
| Enter | Select the highlighted option. With none highlighted, commit the draft as with the list closed. |
| Tab | Default `"leave"`: move focus on, and the list closes on blur. With `tabBehavior="accept"` and a highlighted option, select it and keep focus. With `"Tab"` in `delimiters` and a non-empty draft: select the highlighted option, or commit the draft if none is highlighted. |
| Escape | Close the list, keep the draft. A second Escape clears the draft. |
| ArrowLeft, ArrowRight | With a highlighted option, clear the highlight and move the caret. |

The same keys work in a windowed list (`VirtualListbox`): the option a key moves to is rendered and scrolled into view first, however far away it is.

With `allowCreate={false}`, committing a draft selects the option whose key equals the draft. Without one it rejects with `not-allowed` and shows `messages.notAllowed`.

## Tag focused

| Key | Action |
|---|---|
| ArrowLeft, ArrowRight (flipped in RTL) | Previous or next tag. Past the last tag returns to the input. |
| Home, End | First or last tag. |
| Backspace, Delete | Remove the tag, or all selected tags when more than one is selected. Focus moves to the next tag, else the previous, else the input. |
| Enter, F2 | Edit the tag when `editable`. Enter saves and Escape cancels inside the edit field. |
| Space | Toggle selection of the tag. |
| Shift+ArrowLeft, Shift+ArrowRight | Extend the selection. |
| Ctrl or Cmd+A | Select all tags. |
| Ctrl or Cmd+C, Ctrl or Cmd+X | Copy or cut the selected labels (or the focused one) joined by `copyJoin`. |
| Escape | Focus the input. |
| Printable | Focus the input. |
| Alt+ArrowLeft, Alt+ArrowRight (flipped in RTL) | With `reorderable`: move the tag one place and keep focus on it. |
| Alt+Home, Alt+End | With `reorderable`: move the tag to the start or the end. |
| Ctrl or Cmd+Z | With `history`: undo the last tag change. Shift adds redo, Ctrl+Y also redoes. |

## Mouse and touch

- A click on a suggestion selects it and keeps focus in the input. Mouse down on a remove button does not blur the field.
- Copy and cut work without the Clipboard API, cut still removes the tag. With `readOnly` or `disabled`, selection and removal by key are blocked. In a `readOnly` input Backspace and Delete are consumed (`preventDefault`), so no browser gives them another meaning such as going back in history.
- The remove button removes the tag and returns focus to the input. It is not in the Tab order.
- Ctrl or Cmd+click on a tag toggles its selection. A double click edits it when `editable`.
- A click on empty space in the component focuses the input.
- With `reorderable`, press a tag and move 4 px to drag it. The tag follows the pointer, the nearest tag is outlined, release drops it. Escape cancels. Touch and pen work the same, and tags set `touch-action: none` so the page does not scroll under the drag. `moveButtons` adds buttons that move a tag one place with a plain click or tap.
