# CSS variables and data attributes

This page lists the public styling surface of birka: the CSS custom properties and the `data-*` attributes. Anything not listed here can change in a minor release.

## CSS variables

The stylesheet reads each variable with a built-in fallback and never redeclares it. Set any of them on the component, on an ancestor or on `:root`. Every colour default is a `light-dark()` pair in `oklch()`: zinc neutrals with a slight cool tint (hue 286) and one indigo accent (hue 277).

### Colours

| Variable | Used for | Light | Dark |
|---|---|---|---|
| `--ti-bg` | Field background | `oklch(1 0 0)` | `oklch(0.2 0.007 286)` |
| `--ti-fg` | Text | `oklch(0.21 0.007 286)` | `oklch(0.95 0.007 286)` |
| `--ti-muted` | Placeholder, descriptions, group headings, status rows, limit message | `oklch(0.53 0.007 286)` | `oklch(0.7 0.007 286)` |
| `--ti-border` | Field border, pending tag outline, scrollbar | `oklch(0.87 0.007 286)` | `oklch(0.36 0.007 286)` |
| `--ti-border-hover` | Field border on hover | `oklch(0.78 0.007 286)` | `oklch(0.46 0.007 286)` |
| `--ti-accent` | Check mark of a selected option, border of selected tags | `oklch(0.51 0.23 277)` | `oklch(0.78 0.112 277)` |
| `--ti-focus-ring` | Focus colour: field border and ring, caret, outline of a focused tag, drop bar | `oklch(0.585 0.2 277)` | `oklch(0.7 0.15 277)` |
| `--ti-shadow` | Resting shadow of the field | `0 1px 2px oklch(0 0 0 / 0.05)` | same |
| `--ti-chip-bg` | Tag background | `oklch(0.953 0.007 286)` | `oklch(0.275 0.007 286)` |
| `--ti-chip-fg` | Tag text | `oklch(0.27 0.007 286)` | `oklch(0.92 0.007 286)` |
| `--ti-chip-hover-bg` | Tag background on hover | `oklch(0.92 0.007 286)` | `oklch(0.32 0.007 286)` |
| `--ti-chip-border` | Tag border | `transparent` | `transparent` |
| `--ti-chip-selected-bg` | Selected tag background | `oklch(0.93 0.033 274)` | `oklch(0.31 0.085 277)` |
| `--ti-chip-selected-fg` | Selected tag text | `oklch(0.4 0.19 277)` | `oklch(0.9 0.049 277)` |
| `--ti-chip-selected-border` | Selected tag border | `--ti-accent` at 30% | `--ti-accent` at 30% |
| `--ti-chip-invalid-bg` | Tag that flashes after a rejected duplicate | `oklch(0.96 0.02 20)` | `oklch(0.26 0.07 22)` |
| `--ti-popup-bg` | Popup background, lifted tag while dragging | `oklch(1 0 0)` | `oklch(0.268 0.007 286)` |
| `--ti-popup-border` | Hairline around the popup, group separators | `oklch(0 0 0 / 0.1)` | `oklch(1 0 0 / 0.1)` |
| `--ti-popup-shadow` | Popup shadow, two layers | `0 1px 2px` at 6% and `0 8px 24px -4px` at 12% black | the same layers at 30% and 50% |
| `--ti-option-active-bg` | Active option | `oklch(0.963 0.007 286)` | `oklch(0.315 0.007 286)` |
| `--ti-group-heading-fg` | Group heading text | `--ti-muted` | `--ti-muted` |
| `--ti-group-border` | Line between groups | `--ti-popup-border` | `--ti-popup-border` |
| `--ti-mark-fg` | Matched text colour | `inherit` | `inherit` |
| `--ti-mark-bg` | Matched text background | `none` | `none` |
| `--ti-invalid` | Invalid border and ring, error texts | `oklch(0.53 0.2 27)` | `oklch(0.72 0.17 22)` |
| `--ti-disabled-bg` | Field background when disabled or read-only | `oklch(0.968 0.007 286)` | `oklch(0.165 0.007 286)` |
| `--ti-disabled-fg` | Text when disabled | `--ti-muted` | `--ti-muted` |
| `--ti-disabled-chip-bg` | Disabled tag background | `--ti-chip-bg` | `--ti-chip-bg` |
| `--ti-disabled-chip-fg` | Disabled tag text | `--ti-muted` | `--ti-muted` |

### Size, shape and type

| Variable | Used for | Default |
|---|---|---|
| `--ti-font` | Font family | `inherit` |
| `--ti-font-size` | Text size | `0.875rem`, `1rem` on coarse pointers so that iOS does not zoom into the input |
| `--ti-chip-font-size` | Tag text size | `0.93em` |
| `--ti-mark-weight` | Weight of matched text | `600` |
| `--ti-group-heading-size` | Group heading size | `0.86em` |
| `--ti-field-height` | Minimum height of the field | `40px` |
| `--ti-field-padding` | Padding of the field | `6px` |
| `--ti-chip-height` | Height of a tag and of the input row | `26px`, `32px` on coarse pointers |
| `--ti-option-height` | Minimum height of an option and of a status row | `36px`, `44px` on coarse pointers |
| `--ti-gap` | Gap between tags | `4px` |
| `--ti-radius` | Corner radius of field and popup | `10px` |
| `--ti-chip-radius` | Corner radius of a tag | `6px` |
| `--ti-option-radius` | Corner radius of an option | `6px` |
| `--ti-focus-ring-width` | Width of the soft halo around the focused field | `3px` |
| `--ti-focus-ring-alpha` | Share of the focus colour in the halo, the rest is transparent | `24%` |
| `--ti-target` | Visible size of the remove and move buttons | `20px`, `32px` on coarse pointers |
| `--ti-hit` | Hit area of those buttons, without growing them | `24px`, `44px` on coarse pointers |
| `--ti-icon-size` | Icon or avatar from `renderIcon` | `1.25em` |
| `--ti-icon-radius` | Its corner radius, `50%` for avatars | `0` |
| `--ti-popup-max-height` | Height at which the popup scrolls | `16rem` |
| `--ti-z` | Stacking order of the popup | `20` |

A compact field is a matter of three variables: `--ti-field-height: 36px`, `--ti-chip-height: 22px` and `--ti-option-height: 32px`.

## How do I get dark mode?

Colours use `light-dark()`. The stylesheet never sets `color-scheme`, so the page decides: set `color-scheme: light dark` on `:root` or an ancestor to follow the operating system, or `color-scheme: dark` or `light` to force a mode. Alternatively put `data-theme="dark"` or `"light"` on an ancestor or on the component's root element. Without any of these, the colours are light. A browser without `light-dark()` reads the same defaults from an `@supports not` block as plain values and follows `prefers-color-scheme` only: a forced `color-scheme` or `data-theme` needs the function.

## Focus

The component shows exactly one focus indicator: the field takes `--ti-focus-ring` as the colour of its own 1px border, and a soft halo of the same colour sits directly against that border, `--ti-focus-ring-width` wide at `--ti-focus-ring-alpha`. There is no gap and no second line, so it reads as one ring with a soft edge. The text input inside never draws an outline, a border or a shadow, also when the page has a global `:focus-visible` rule. A tag that has keyboard focus shows a 2px outline in the focus colour inside the ring. An invalid field uses `--ti-invalid` for border and ring.

## States

Matched text is told by weight, not by a background. Set `--ti-mark-fg` or `--ti-mark-bg` to add colour.

A disabled field is muted and uses explicit colours, not opacity. A read-only field keeps its text colour on the disabled background. Tags that cannot be removed (disabled, read-only, or a tag with `disabled`) show no remove button.

A tag that waits for asynchronous validation (`data-pending`) has a dashed outline and a spinner. While a tag is dragged (`data-dragging`) it is lifted with the popup shadow, and a bar in the focus colour on the tag with `data-drop-target` marks where it lands.

## Motion, contrast modes and writing direction

Inside `prefers-reduced-motion: no-preference` the popup fades and scales in from 96% in 160ms and fades out in 110ms, a new tag fades and scales in from 90% in 140ms, and colours change in 120ms. Only opacity, scale and colours animate, so nothing moves the layout. A popup that is placed by script (`portal`) only fades in. With reduced motion nothing animates and the spinner stands still.

A `forced-colors: active` block replaces the ring with a `Highlight` outline on the field, marks an invalid field with a dashed `CanvasText` outline and a flashing duplicate tag with a dashed `Highlight` outline (colour alone is not available there), gives tags and the popup a `CanvasText` border, and maps the active option, selected tags, icons and disabled parts to system colours.

Layout uses logical properties, so right-to-left works without extra CSS. The glyphs of the move buttons are mirrored.

## Data attributes

| Element | Attributes |
|---|---|
| Root | `data-ti-root`, `data-state="open\|closed"`, `data-disabled`, `data-readonly`, `data-invalid`, `data-loading`, `data-max-reached`, `data-has-tags` |
| Tag | `data-tag`, `data-tag-key` (the raw tag id), `data-selected`, `data-focused`, `data-editing`, `data-flash`, `data-created`, `data-disabled`, and with `birka/reorder`: `data-reorderable`, `data-dragging`, `data-drop-target` |
| Pending tag | `data-pending` (with `birka/async-validate`) |
| Option | `data-option`, `data-active`, `data-selected`, `data-create`, `data-recent` |
| Matched text | `data-match` on `<mark>` |
| Popup | `data-ti-popup`, `data-state="open\|closed"`, `data-side="bottom\|top"` when placed by script |
| Parts | `data-ti-label`, `data-ti-box` (wraps field and popup), `data-ti-popup-status="loading\|error\|empty"`, `data-ti-limit`, `data-ti-field`, `data-ti-tags`, `data-ti-tag-label`, `data-ti-remove`, `data-ti-move="earlier\|later"`, `data-ti-edit`, `data-ti-input`, `data-ti-listbox`, `data-ti-option-text` (label and description), `data-ti-option-label`, `data-ti-description`, `data-ti-icon`, `data-ti-group-item`, `data-ti-group`, `data-ti-group-heading`, `data-ti-group-label`, `data-ti-group-count`, `data-ti-custom` (on a status row with `renderEmpty` or `renderLoading`), `data-ti-error`, `data-ti-sr` |

Boolean attributes are present with an empty value or absent. Add classes to the parts with `classNames`, see [API reference](api.md#component-props-slots-and-render-props).

The remove and move buttons hold an inline SVG glyph that is hidden from assistive technology. The check of a selected option and the icon of an error text are drawn by the stylesheet.

The popup is placed against `data-ti-box`. It opens below the field and flips above only when it does not fit. With CSS anchor positioning it uses `position: fixed` and the field as its anchor. The anchor name is `--ti-field`, limited to the component with `anchor-scope`, so several fields on a page do not share it. Elsewhere it falls back to absolute positioning below the box. A transformed ancestor breaks `position: fixed`, and an ancestor with `overflow` clips the fallback. Use the [`portal` prop](api.md#popup-in-a-portal) in those cases. A popup in a portal is placed by script and has `data-side="bottom|top"`. In a portal container it sits inside a `data-ti-portal` element, outside of `data-ti-root`, so write selectors for the popup without the root in front. The `--ti-*` variables that apply to the component are copied onto that element. The listbox (`data-ti-listbox`) is the element that scrolls inside the popup, which clips it and limits the height with `--ti-popup-max-height`. With `VirtualListbox` the rows sit in an inner list with `data-ti-virtual` (inside a `data-ti-window` item), and an active option outside of the rendered window has `data-ti-pinned`. At the tag limit the input collapses to an invisible, focusable 1px input, and the `maxReached` message (`data-ti-limit`) takes its place inside the field.
