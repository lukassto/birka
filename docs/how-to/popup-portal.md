# Put the popup into a portal

This guide shows what to do when the suggestion popup is cut off or lands in the wrong place. That happens when an ancestor of the field has `overflow: hidden`, a `transform` or a `filter`, for example inside a scrolling panel, a card or a dialog.

## Use the top layer

The portal is an optional feature. Register it once, then set `portal`.

```tsx
import { portal } from "birka/portal";

const features = [portal];

<TagsInput label="Tags" suggestions={tags} features={features} portal />
```

The popup is shown in the browser's top layer. Nothing clips it and nothing covers it, and it stays in its place in the DOM, so your CSS variables, selectors and ids keep working. This is the option to try first.

## Render into a container

```tsx
<TagsInput
  label="Tags"
  suggestions={tags}
  features={features}
  portal={() => document.getElementById("layers")}
/>
```

Pass an element, a function that returns one, or `{ container }`. Use this when your app has one layer element for all overlays, or needs its own stacking order. The popup then sits outside of the component:

- The `--ti-*` variables that apply to the component are copied along, so the theme stays.
- A selector like `.my-form [data-ti-popup]` no longer matches. Select `[data-ti-popup]` directly.
- The container must be in the same document or shadow tree as the field. Inside a shadow root, pass the shadow root or an element in it.

## Inside a modal dialog

A `<dialog>` opened with `showModal()` is in the top layer itself. Use `portal` (top layer), or a container inside the dialog. A container outside of the dialog is inert.

## Server rendering

Nothing to do. The popup is rendered in place on the server and moves after hydration. The reference is in [popup in a portal](../reference/api.md#popup-in-a-portal).
