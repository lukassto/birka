/** Code shown in the recipes. Kept as strings so the page and the copy button share one source. */
export const RECIPES = {
  form: {
    title: 'Plain form submit',
    lead: 'Set name and the component renders one hidden input per tag. The draft text is never submitted. Enter submits only when the draft is empty.',
    code: `<form onSubmit={(event) => {
  event.preventDefault();
  const tags = new FormData(event.currentTarget).getAll('tags');
}}>
  <TagsInput name="tags" aria-label="Tags" defaultValue={['React']} />
  <button type="submit">Save</button>
  <button type="reset">Reset</button>
</form>`,
  },
  hookForm: {
    title: 'react-hook-form',
    lead: 'The component is fully controlled compatible. Forward the ref so errors can focus the field, and pass the array first, not an event.',
    code: `<Controller
  name="tags"
  control={control}
  rules={{ validate: (v) => v.length >= 2 || 'Add at least two tags' }}
  render={({ field }) => (
    <TagsInput
      ref={field.ref}
      name={field.name}
      value={field.value ?? []}
      onChange={field.onChange}
      onBlur={field.onBlur}
      aria-label="Tags"
    />
  )}
/>`,
  },
  next: {
    title: 'Next.js and SSR',
    lead: 'The component is a client component and does not touch window during render. Ids come from useId, so server and client markup match. This site is rendered to static HTML and hydrated the same way.',
    code: `'use client';
import { TagsInput } from 'birka';
import 'birka/styles.css';

export function Tags() {
  return <TagsInput aria-label="Tags" suggestions={['React', 'Next.js']} />;
}`,
  },
} as const;

export const RECIPE_UI = {
  submit: 'Submit',
  reset: 'Reset',
  formResult: 'FormData.getAll("tags")',
  formEmpty: 'Nothing submitted yet.',
  hookFormResult: 'Submitted value',
  hookFormInvalid: 'Add at least two tags',
  requiredHint: 'Try submitting with no tags: the browser shows its native message on the field.',
  requiredLabel: 'Topics (required)',
  hookFormLabel: 'Two or more topics',
} as const;
