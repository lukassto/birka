# Show very long lists

This guide shows how to offer ten thousand or more suggestions without rendering them all. The windowed list lives in its own entry point, so it costs nothing until you import it.

## Use the windowed list

```tsx
import { TagsInput } from "birka";
import { VirtualListbox } from "birka/virtual";

<TagsInput
  label="City"
  suggestions={cities}
  maxSuggestions={Infinity}
  listbox={VirtualListbox}
/>;
```

`maxSuggestions` is 8 by default, so raise it. Keep the `cities` array stable, define it outside the component or with `useMemo`.

Rows may differ in height: descriptions, group headings and `renderSuggestion` content are measured. Give rows padding, not margins.

## Change the popup height

Set `--ti-popup-max-height`. The list reads the height of the popup, there is no row count to configure.

## Build your own list with the hook

```tsx
import { useVirtualList } from "birka/virtual";

const [scrollElement, setScrollElement] = useState<HTMLElement | null>(null);
const { items, listRef, listStyle } = useVirtualList({
  rows: api.state.rows,
  activeRow,
  enabled: api.state.open,
  scrollElement,
});
```

Put `setScrollElement` as `ref` on the element that scrolls, `listRef` and `listStyle` on the element that holds the rows, and render `items` in it with `item.ref` and `item.style` on each row. `activeRow` is the index of the active option in `rows`. Destructure the result as shown: the React lint rules treat an object that holds a ref callback as a ref. The reference is in [long lists](../reference/api.md#long-lists).

## What to expect

Scrolling and holding an arrow key stay at 60 frames per second with 50,000 options in Chromium, Firefox and WebKit (`e2e/popup-virtual-perf.spec.ts`). Matching still looks at every suggestion on each key press. For much larger sets, [load suggestions from a server](async-suggestions.md).
