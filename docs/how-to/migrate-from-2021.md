# Migrate from react-autocomplete-tags-input

This page maps the old API of the archived [react-autocomplete-tags-input](https://github.com/lukassto/react-autocomplete-tags-input) to birka.

| Old | birka |
|---|---|
| Hard-coded limit of 5 tags | `maxTags`, unlimited by default. |
| Hard-coded 3 suggestions | `maxSuggestions`, 8 by default. |
| Bundled JSON suggestions | None bundled. Pass `suggestions` as an array or an async function, so a JSON import still works. |
| `ref.checkTags()` | `ref.current.validate()` returns `{ valid, errors }`. `ref.current.commit()` forces the draft through. |
| Index keys | Stable `id` per tag. |
| No duplicate handling | `allowDuplicates`, `onDuplicate`, feedback by announcement and `data-flash`. |
| Uncontrolled only | `value` and `defaultValue`. |

Install birka, remove the old package, replace the component with `TagsInput` and import `birka/styles.css`. Tags are `string[]` or `Tag[]` objects, see the [API reference](../reference/api.md#what-is-a-tag).
