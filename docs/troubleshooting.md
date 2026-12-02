# Troubleshooting

Each entry gives the symptom or message, the cause and the fix.

## Warning: the input has no accessible name

Development builds log it. Pass `aria-label`, `aria-labelledby` or the `label` prop. Every form control needs a name.

## Suggestions are slow or the cache never hits

A new array literal on each render defeats the cache. Move the array outside the component or wrap it in `useMemo`. A function source can be inline. Change `suggestionsKey` to clear its cache on purpose.

## Warning: switching between controlled and uncontrolled

`value` was `undefined` at one render and defined at another. Use `value` from the first render, with `[]` as the initial state, or use only `defaultValue`.

## Pressing Enter submits my form

Enter submits when the draft is empty. If the form submits with text in the field, another handler on the form or a wrapper element is calling `submit`. If you never want it, prevent the default of Enter in a `keydown` handler on the form.

## A suggestion click blurs the input or adds nothing

A parent element is handling `mousedown` and moving focus. Do not call `stopPropagation` on `mousedown` for the popup.

## A hydration mismatch is reported

Something rendered a different value on server and client. birka uses `useId` and no browser globals during render, so check for your own code first. If it comes from birka, please file a bug with the framework version.

## The popup is cut off by a parent

An ancestor has `overflow: hidden`. The popup renders inside the component and is not portalled, so remove the clipping from the ancestor.

## Dark mode does not apply

The stylesheet never sets `color-scheme`. Set `color-scheme: light dark` or `dark` on `:root` or an ancestor, or `data-theme="dark"`.

## The popup is misplaced inside a transformed element

The popup uses `position: fixed` with anchor positioning, and a transformed ancestor breaks that. Move the transform or override the popup CSS through `classNames`.

## The popup opens above instead of below

It opens below and flips above only when it does not fit in the viewport. Check the space under the field.

## Tags show with no styling

The stylesheet is not imported. Add `import "birka/styles.css"` once, or style the data attributes yourself.

## Paste adds fewer tags than expected

Duplicates, tags over `maxLength`, `validate`, or the `maxTags` and `maxPasteItems` limits rejected the rest. The announcement lists how many were skipped, and `onReject` reports each reason.

## npm publish fails with ENEEDAUTH (maintainers)

The trusted publisher on npm does not match the workflow. See [how releases work](how-to/release.md#what-if-a-release-fails).
