# Control pasting and delimiters

This page shows how to change which keys and characters create tags, and what happens when someone pastes a list.

## Which keys create a tag?

`delimiters` defaults to `["Enter", ","]`. Add `";"` or `" "` to split on those too. Tab is opt-in because trapping Tab hurts keyboard users, see [ADR 0006](../adr/0006-tab-leaves-the-field.md). With `"Tab"` listed, Tab accepts a highlighted option or commits the draft.

```tsx
<TagsInput aria-label="Emails" delimiters={["Enter", ",", ";", " "]} />
```

Delimiter characters also work on Android keyboards that report `Unidentified` keys, because birka also splits the text of `input` events.

## What happens on paste?

With `pasteBehavior="split"` (the default), pasted text is split on the delimiter characters and on newlines and tabs, so a column copied from a spreadsheet becomes tags. Pieces go through the normal [commit pipeline](../explanation/how-it-works.md#what-happens-when-text-is-committed), a rejected piece does not stop the rest, and the result is announced once, for example "3 tags added, 2 skipped."

- `maxPasteItems` caps the batch (default 500). Rejections are reported through `onReject`, aggregated after 20 events.
- Delimiters that are not `Enter` or `Tab` also split pasted text. With `pasteQuote`, quoted pieces stay whole, see below.
- A pasted text without a delimiter, newline or tab is inserted as typed text.
- `pasteBehavior="insert"` inserts the text into the input unchanged.

## How do I keep commas inside a pasted piece?

Spreadsheets and CSV files quote fields that contain the delimiter. Turn on `pasteQuote` to read pasted text the same way.

```tsx
<TagsInput aria-label="Cities" pasteQuote />
```

Pasting `"Washington, D.C.", Paris` gives two tags, `Washington, D.C.` and `Paris`. The rules follow CSV:

- A piece is quoted only when its first non-space character is the quote. `5" pipe` is plain text.
- A doubled quote inside a quoted piece is one literal quote: `"say ""hi"""` gives `say "hi"`.
- Newlines and tabs inside the quotes stay part of the piece, and the default transform collapses them to spaces.
- A quote that is never closed, or is followed by other text before the delimiter, is plain text.
- Pass a string for another quote character, for example `pasteQuote="'"`.

The option applies to paste only. Typed text still splits at every delimiter. A pasted text that merely contains a quote, without starting with one or containing a delimiter, is inserted as typed text.
