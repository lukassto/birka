# Getting started

Install birka, render a tags input, handle its value, add a suggestion source and submit it with a form. It takes about ten minutes and assumes a React 18 or 19 project in TypeScript.

## 1. Install the package

```sh
npm install birka
pnpm add birka
yarn add birka
bun add birka
```

## 2. Render the component

```tsx
import { useState } from "react";
import { TagsInput } from "birka";
import "birka/styles.css";

export function Skills() {
  const [value, setValue] = useState<string[]>([]);
  return <TagsInput aria-label="Skills" value={value} onChange={setValue} />;
}
```

Type a word and press Enter or a comma. The word becomes a tag. Press Backspace twice in an empty field: the first press selects the last tag, the second removes it. Every input needs a label, so pass `aria-label` or `aria-labelledby`.

## 3. Add suggestions

```tsx
const skills = ["React", "Redux", "TypeScript", "Vite", "Vitest"];

<TagsInput aria-label="Skills" value={value} onChange={setValue} suggestions={skills} />
```

Type `re`. The list shows React and Redux with the match marked. Use ArrowDown and Enter, or click. Define the array outside the component, or wrap it in `useMemo`, so birka can cache it.

## 4. Set limits

```tsx
<TagsInput ... maxTags={5} allowCreate={false} />
```

With `allowCreate={false}` only suggestions can become tags. At five tags, typing is blocked and the limit is announced.

## 5. Submit with a form

```tsx
<form method="post" action="/profile">
  <TagsInput aria-label="Skills" name="skills" value={value} onChange={setValue} suggestions={skills} />
  <button type="submit">Save</button>
</form>
```

Each tag is submitted as its own `skills` value. Details are in [use birka in forms](../how-to/forms.md).

## 6. Paste a list

Copy `Vite, Zod, tsx` and paste it into the field. You get three tags, one `onChange` call and one announcement.

## What next?

- Load suggestions from a server: [async suggestions](../how-to/async-suggestions.md).
- Look up a prop: [API reference](../reference/api.md).
