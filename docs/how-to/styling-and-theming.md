# Style and theme birka

This page shows the three ways to change how birka looks: variables, attributes and render props.

## How do I change colours and spacing?

Import `birka/styles.css` and set the variables on the component, an ancestor or `:root`.

```css
.skills {
  --ti-radius: 12px;
  --ti-chip-bg: #eef0ff;
  --ti-focus-ring: #4f46e5;
}
```

The list of variables is in [styling](../reference/styling.md). Dark mode needs `color-scheme` or `data-theme` on `:root` or an ancestor, see [styling](../reference/styling.md#how-do-i-get-dark-mode).

## How do I style without the stylesheet?

Skip the import and style the `data-*` attributes, for example `[data-tag][data-selected] { ... }`. With Tailwind, use `classNames` to add utility classes to the parts.

## How do I replace parts?

Use `renderTag` and `renderSuggestion`. Spread `ctx.props` onto the `<li>` that `renderTag` returns, otherwise the ARIA wiring and keyboard handling break. For anything else, build your own markup from the hook, see the [API reference](../reference/api.md#what-does-the-hook-return).

## Which size does the stylesheet add?

The stylesheet is separate from the JavaScript, so SSR and Server Components need no style runtime.
