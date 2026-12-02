# How it works

This page explains the moving parts behind birka: the layers, how text is committed, how suggestions are matched, and how the hard cases (IME, paste, async races, StrictMode) are handled. Props and defaults are in the [API reference](../reference/api.md).

## How is the code layered?

Three layers, each importable alone:

1. **core**: pure TypeScript with no React. Matching, ranking, splitting, the reducer, the keymap, announcements, ids.
2. **react**: `useTagsInput` wires the reducer, refs and effects, and returns prop getters. No styling.
3. **ui**: `TagsInput`, composed only from the hook, with CSS variables, `data-*` attributes and `classNames`.

The reducer is pure. It returns the next state and a list of effects such as focus, announce, copy and the callbacks. The hook runs the effects. That is why keyboard and selection behaviour is tested without a DOM. See [ADR 0002](../adr/0002-pure-core-headless-hook-styled-component.md).

## What happens when text is committed?

The order is fixed:

1. Raw text.
2. Split by delimiters.
3. Per piece: `transform`, length checks, duplicate check, `maxTags` check, `validate`.
4. Commit.

A rejected piece does not stop the others. `validate` is synchronous. A paste of many items runs through the same pipeline in one pass, with duplicates detected against the tags added earlier in the same paste, and is committed as a single action: one `onChange`, one announcement, one render.

## How are suggestions matched and ranked?

Text is normalized with NFKD, combining marks on Latin and Greek letters are stripped when `ignoreDiacritics` is on (Cyrillic, kana, Hangul and Indic marks are kept), case is folded with the locale, and whitespace collapses. German `ß` folds to `ss` for matching only. Positions are mapped back to the original string, because NFKD changes length, so highlights land on the right characters.

Ranking is exact, then prefix, word-prefix, contains, fuzzy. Ties keep the order you supplied, not alphabetical order. Static arrays are normalized once per array identity. Rendering is capped by `maxSuggestions`, so 10,000 static suggestions are scanned, never rendered. The list is not windowed.

## How does async suggestion loading avoid stale results?

Each request gets an increasing id and its own `AbortController`. A new request aborts the previous one. A response is applied only if its id is still the latest. Abort errors are ignored, other errors go to `onSuggestionsError`. Results are shown only for the query they were fetched for, so the list is empty with `aria-busy` and `data-loading` between a query change and the response, never stale. The source receives the trimmed raw query. On unmount, the request is aborted. Results are cached per folded query, and `suggestionsKey` clears the cache.

## How does it behave under IME composition?

While composing, Enter, delimiters, Backspace and arrows are not treated as commands. The keymap receives `isComposing` and returns nothing. Safari can fire `compositionend` before the final Enter keydown, so an Enter within 30 ms after `compositionend` is ignored. This is a guard from the keymap tests and still needs a real-device check. On Android keyboards the key is often reported as `Unidentified`, so delimiter characters are also detected in the text of the `input` event, and the text is split there.

## What does StrictMode change?

Nothing observable. Effects are idempotent, ids come from `useId`, subscriptions are set up and torn down symmetrically, and the fetch effect aborts its own controller in cleanup. The simulated mount, unmount, mount produces one applied response and no duplicate `onChange` or `onOpenChange`.

## How do forms work?

With `name`, birka renders one hidden input per tag. The visible input has no name, so the draft is never submitted. A reset of the owning form restores `defaultValue`. See [use birka in forms](../how-to/forms.md).
