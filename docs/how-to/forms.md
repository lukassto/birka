# Use birka in forms

This page shows how birka submits with a native form, resets with it, validates, and works with react-hook-form and with Server Actions. Why the value travels in hidden inputs and not in a form-associated custom element is in [ADR 0009](../adr/0009-no-form-associated-custom-element.md).

## How do tags get submitted?

Set `name`. birka renders one hidden input per tag, so the server receives repeated values.

```tsx
<form action="/profile" method="post">
  <TagsInput aria-label="Skills" name="skills" defaultValue={["React", "Vite"]} />
  <button type="submit">Save</button>
</form>
```

```ts
new FormData(form).getAll("skills"); // ["React", "Vite"], in order
```

The submitted value of a tag is `tag.value ?? tag.label`. The visible input has no `name`, so draft text is never submitted. With `serialize="json"` (a JSON array) or `"csv"` (values joined by a comma) one hidden input holds all values.

`disabled` removes the hidden inputs, `readOnly` keeps them.

## How do I use a form elsewhere on the page?

Pass the id of the form as `form`, as on a native input. birka forwards it to the hidden inputs and to the text input. The tags are then submitted with that form, `required` blocks it, its reset restores the tags, and Enter in the empty text input submits it.

```tsx
<form id="profile" action="/profile" method="post">
  <button type="submit">Save</button>
</form>
<TagsInput aria-label="Skills" name="skills" form="profile" />
```

## How does reset work?

A reset button and `form.reset()` both restore the `defaultValue` from the first render, clear the draft and call `onChange` with the reason `reset`. If a listener cancels the `reset` event with `preventDefault()`, the tags stay, as the native fields do. In controlled mode birka only calls `onChange`, apply the value in your state.

## What does Enter do inside a form?

While the draft is not empty, or the list is open with a highlighted option, Enter belongs to birka and does not submit. With an empty draft, Enter submits as usual. To never submit on Enter, handle `keydown` on the form yourself.

## How does `required` work?

`required` sets `aria-required`. While there is no tag, the text input also carries a custom validity (`setCustomValidity`) with the `required` message of the catalog, "Add at least one tag." in English. The browser therefore blocks the submit, focuses the real text input and shows that text in its own validation message. The input matches `:invalid` until the first tag is added.

The message is set whenever the number of tags, `required` or the catalog changes, so it is already in place before the first submit attempt and it is gone as soon as a tag exists. Change the text through `messages.required`, see [messages](../reference/messages.md). A `disabled` or `readOnly` field is not validated, as with native inputs. Before the page is hydrated there is no validation, so check the value on the server as well.

## How do I use react-hook-form?

birka is controlled-compatible, so use `Controller`:

```tsx
const { control, handleSubmit } = useForm<{ skills: string[] }>({
  defaultValues: { skills: ["React"] },
});

<Controller
  name="skills"
  control={control}
  rules={{ validate: (value) => value.length >= 2 || "Add at least two skills" }}
  render={({ field, fieldState }) => (
    <TagsInput
      aria-label="Skills"
      name={field.name}
      ref={field.ref}
      value={field.value}
      onChange={field.onChange}
      onBlur={field.onBlur}
      invalid={fieldState.invalid}
    />
  )}
/>
```

`ref` exposes `focus()`, so react-hook-form can focus the field on an error. `field.value` is `string[]`, so the submitted data are the tag values. `onBlur` fires when focus leaves the whole component, not when it moves between a tag and the input. Formik and TanStack Form follow the same contract. `setValue` and `reset()` of the form arrive through `value`. Give the field a default in `defaultValues`, so `field.value` is never `undefined`. Leave `required` off and use `rules`, otherwise the browser's validation and the one of react-hook-form both speak.

## How do I use a Server Action or a form action?

Leave the component uncontrolled and set `name`. The action receives the tags as repeated `FormData` values, with or without JavaScript, because the hidden inputs are part of the server-rendered HTML.

```tsx
// app/profile/actions.ts
"use server";

export async function saveSkills(_previous: string, data: FormData): Promise<string> {
  const skills = data.getAll("skills").map(String);
  if (skills.length === 0) return "Add at least one skill.";
  await db.profile.update({ skills });
  return `Saved ${skills.length} skills.`;
}
```

```tsx
// app/profile/SkillsForm.tsx
"use client";

import { useActionState } from "react";
import { TagsInput } from "birka";
import { saveSkills } from "./actions";

export function SkillsForm({ skills }: { skills: string[] }) {
  const [message, action, pending] = useActionState(saveSkills, "");
  return (
    <form action={action}>
      <TagsInput aria-label="Skills" name="skills" defaultValue={skills} required />
      <button type="submit" disabled={pending}>Save</button>
      <p role="status">{message}</p>
    </form>
  );
}
```

React resets an uncontrolled form after its action has run. birka follows that reset like any other and shows `defaultValue` again. To show what was saved, pass the saved value as `defaultValue` and change the `key` of the component, or control the value with `value` and `onChange`. Validate in the action too: the draft text is never submitted, and `required` only runs in a hydrated page. Setup for the App Router is in [Next.js and SSR](nextjs-and-ssr.md).
