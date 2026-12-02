# Show recent tags

This guide shows how to offer the tags a user picked last when the field gets focus, before anything is typed. birka lists them, you keep them.

## Pass the list

```tsx
import { useState } from "react";
import { TagsInput } from "birka";

function Labels() {
  const [recent, setRecent] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem("recent-labels") ?? "[]"),
  );
  return (
    <TagsInput
      label="Labels"
      suggestions={searchLabels}
      recent={recent}
      onAdd={(tag) => {
        const next = [tag.label, ...recent.filter((label) => label !== tag.label)].slice(0, 20);
        setRecent(next);
        localStorage.setItem("recent-labels", JSON.stringify(next));
      }}
    />
  );
}
```

Put the newest entry first. With `recent`, focus opens the list, also for a function source. The function is not called for the empty draft.

In a server-rendered app, read `localStorage` in an effect, not during render.

## Set the limits

`maxRecent` is 5. Tags that are already selected are skipped and do not use up the limit. Recent tags count towards `maxSuggestions`.

## Keep the list closed on focus

Pass `showOnFocus={false}`. ArrowDown then opens the list with the recent tags.

## Style recent options

A recent option has `data-recent`. The reference is in [recent tags](../reference/api.md#recent-tags).
