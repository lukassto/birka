# Load suggestions from a server

This page shows how to pass an async function as `suggestions`, and what birka does for you around it.

```tsx
const search = async (query: string, { signal }: { signal: AbortSignal }) => {
  const response = await fetch(`/api/skills?q=${encodeURIComponent(query)}`, { signal });
  if (!response.ok) throw new Error(`Search failed: ${response.status}`);
  return (await response.json()) as string[];
};

<TagsInput aria-label="Skills" suggestions={search} debounceMs={200} onSuggestionsError={console.error} />
```

Pass `signal` to `fetch`. birka aborts the previous request when the query changes and on unmount, and ignores late responses, see [how it works](../explanation/how-it-works.md#how-does-async-suggestion-loading-avoid-stale-results).

## What can I tune?

- `minQueryLength`, `emptyQueryBehavior` and `openOnFocus` have different defaults for functions than for arrays, and `debounceMs` (150 ms) applies to functions only, see the [API reference](../reference/api.md#suggestions).
- The function gets the trimmed raw query, not a folded one. Results are shown only for the query they belong to.
- Results are trusted as already filtered. birka still removes selected tags and applies `maxSuggestions`. Set `filterAsyncResults` to also match locally.
- Results are cached by normalized query (`cacheSize`, 20 by default). The function identity does not matter, so an inline function is fine. Change `suggestionsKey` when the results depend on something other than the query, for example a selected category, and birka clears the cache and refetches.
- Errors other than aborts go to `onSuggestionsError`, and the popup shows `messages.error` in its status row.
