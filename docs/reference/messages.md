# Messages and languages

Every string a user reads or hears is a message: the remove button name, the live announcements, the error texts. English is built in. German and Russian are separate entry points, so unused ones stay out of your bundle. The built-in catalog holds the texts of the base component. The texts of an optional feature (`groupCount`, `groupCountLimited`, the reorder, undo and asynchronous validation texts) come with the feature when it is registered. `birka/locales/en`, `de` and `ru` are complete catalogs with all of them.

## How do I change a message?

Pass a catalog or single keys through `messages`, and `locale` for plural rules.

```tsx
import { TagsInput } from "birka";
import { de } from "birka/locales/de";

<TagsInput
  aria-label="Fähigkeiten"
  locale="de"
  messages={{ ...de, maxReached: "Mehr als {max} Tags gehen nicht." }}
/>
```

`messages` is merged over the English catalog, so a missing key falls back to English. `locale` does not select a catalog. It chooses the plural rules (English `one` and `other`, Russian also `few` and `many`) (`Intl.PluralRules`) and the case folding of matching, so pass it together with the catalog.

Values are strings with `{name}` placeholders. Plural messages (`resultsCount`, `recentCount`, `groupCount`, `tagAdded`, `tagRemoved`, `tagsSelected`, `undone`, `redone`) are an object with any of `zero`, `one`, `two`, `few`, `many` and `other`, and `other` is required in a full catalog. Unknown placeholders stay visible and warn in development.

## Which keys exist?

| Key | Parameters | Used for |
|---|---|---|
| `tagsLabel` | | Name of the list of tags. |
| `suggestionsLabel` | | Name of the suggestion list when no `aria-label` is set. |
| `removeTag` | `label` | Name of the remove button. |
| `createOption` | `text` | Text of the create row. |
| `noResults` | | Announced, and shown in the popup status row, when the draft has no suggestions. |
| `resultsCount` | `count` | Announced result count, plural, debounced by 300 ms. |
| `recentCount` | `count` | Announced, plural and debounced, when the list opens without a query and lists `recent` tags. |
| `error` | | Shown in the popup status row and announced instead of a result count when suggestions fail to load. |
| `tagAdded`, `tagRemoved` | `label`, `count` | Plural announcements after one add or remove. |
| `tagsAddedBulk` | `added`, `skipped` | Announcement after a paste or other batch. |
| `tagSelectedForDelete` | `label` | First Backspace press. |
| `tagsSelected` | `count` | Plural, after select all. |
| `cleared` | | After several tags are removed at once. |
| `tagMoved` | `label`, `position`, `count` | After a tag was moved, "moved to position n of m". |
| `tagAtStart`, `tagAtEnd` | `label` | A move was asked for at the first or last place. |
| `moveTagEarlier`, `moveTagLater` | `label` | Names of the move buttons. |
| `reorderHint` | | Hidden instruction that every movable tag is described by. |
| `undone`, `redone` | `count` | Plural, after undo or redo. |
| `nothingToUndo`, `nothingToRedo` | | Undo or redo with an empty history. |
| `validating` | `label` | Announced when an asynchronous check starts. |
| `cancelValidation` | `label` | Name of the cancel button on a pending tag. |
| `tagRejected` | `label`, `reason` | Error and announcement when an asynchronous check fails. |
| `editRejected` | `label`, `reason` | Error and announcement when the asynchronous check of an edited tag fails. |
| `duplicate` | `label` | Rejection text. |
| `maxReached` | `max` | Rejection text, announcement and the inline limit message at the limit. |
| `invalid` | `reason` | Rejection text, the string returned by `validate`. |
| `notValidated` | `label` | Rejection text when `validate` returned a Promise and the `asyncValidate` feature is not registered. |
| `tooShort`, `tooLong` | `min`, `max` | Length rejections. |
| `notAllowed` | `label` | Rejection with `allowCreate={false}`. |
| `editStart`, `editCommit`, `editCancel` | `label` | Editing a tag. |
| `loading` | | Announced, debounced by 300 ms, while an async request is pending. |
| `created` | `label` | Announced when the create option is used. |
| `groupCount` | `count` | Plural. Count in a group heading with `showGroupCounts`, also part of the group's name. |
| `groupCountLimited` | `count`, `total` | The same count when `maxPerGroup` or `maxSuggestions` cut the group. |
| `required` | | The browser's validation message while a `required` field has no tag. |

The option position ("2 of 8") comes from `aria-posinset` and `aria-setsize`, so it has no key. A test checks that all catalogs have the same keys and placeholders.

## Right to left

`dir="auto"` is set on the input when `dir="auto"` is passed, and on tag labels always. Highlights and the typed text of the create row use `<bdi>`, so mixed-script text displays correctly. Arrow keys for tag navigation flip in RTL, see [keyboard](keyboard.md).
