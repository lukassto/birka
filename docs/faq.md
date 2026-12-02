# FAQ

## Does birka work with Next.js and server rendering?

Yes. Import it from a client component. Ids come from `useId` and nothing reads `window` during render. See [Next.js and SSR](how-to/nextjs-and-ssr.md).

## Does it work with React 18?

Yes, 18.2 and newer, and 19. CI runs the tests against both. See [compatibility](reference/compatibility.md).

## Does it work with react-hook-form?

Yes, through `Controller`. See [use birka in forms](how-to/forms.md#how-do-i-use-react-hook-form).

## Can I use it without the stylesheet?

Yes. Style the `data-*` attributes yourself, see [style and theme](how-to/styling-and-theming.md).

## Why do I have to press Backspace twice?

The first press selects the last tag, so one stray key does not delete data. `backspaceRemovesImmediately` changes it. The reasoning is in [ADR 0003](adr/0003-two-step-backspace.md).

## Why does Tab not accept a suggestion?

Tab moves focus, as the WAI-ARIA Authoring Practices ask. Opt in with `tabBehavior="accept"`. See [ADR 0006](adr/0006-tab-leaves-the-field.md).

## Is there a CommonJS build?

No, birka is ESM only. See [ADR 0001](adr/0001-react-only-esm-only.md).

## How big is it?

A size budget is enforced with `pnpm size`, and the current numbers are in the [comparison](explanation/comparison.md#how-big-is-it).

## Can I use it in dark mode?

Yes, set `color-scheme` or `data-theme`, see [styling](reference/styling.md#how-do-i-get-dark-mode).

## Can I reorder tags by dragging?

Yes. Register the `reorder` feature and set `reorderable`, see [reorder tags and undo changes](how-to/reorder-and-undo.md). Tags can also be moved with Alt+Arrow and with buttons.

## Is it accessible?

It follows the WAI-ARIA combobox pattern and is tested with component tests and axe in jsdom. See [accessibility](reference/accessibility.md) for what has and has not been checked.
