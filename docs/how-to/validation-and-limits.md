# Validate tags and set limits

This page shows how to limit the number and length of tags, reject values, and react to rejections.

```tsx
<TagsInput
  aria-label="Emails"
  maxTags={10}
  maxLength={80}
  transform={(raw) => raw.trim().toLowerCase()}
  validate={(tag) => /^\S+@\S+\.\S+$/.test(tag.label) || "Enter a valid email address."}
  onReject={(raw, reason) => log(reason, raw)}
/>
```

- `validate` returns `true` or an error message. It may also return a Promise, see [check a tag on the server](#how-do-i-check-a-tag-on-the-server).
- Rejected text stays in the input with `aria-invalid="true"`, and the message is linked with `aria-describedby` and announced.
- At `maxTags` the input becomes read-only and announces "Maximum of {max} tags reached." Use `maxTagsBehavior="replace-last"` to replace the last tag instead.
- With `allowCreate={false}`, only text that resolves to a known suggestion becomes a tag, on every path including paste and `addOnBlur`. Anything else is rejected with `not-allowed`.
- Duplicates are rejected by default and the existing tag flashes. Use `allowDuplicates` or `onDuplicate` to change that.
- To check everything at once, for example on submit, call `ref.current.validate()`. It returns `{ valid, errors }`, and it re-runs `validate` on the current tags.

## How do I check a tag on the server?

Register the `asyncValidate` feature and return a Promise from `validate`. Pass the `signal` to `fetch`, so the request stops when the tag is cancelled.

```tsx
import { asyncValidate } from "birka/async-validate";

const features = [asyncValidate];

<TagsInput
  aria-label="Usernames"
  features={features}
  validate={async (tag, { signal }) => {
    const res = await fetch(`/api/usernames/${encodeURIComponent(tag.label)}`, { signal });
    return res.ok ? true : "Name is taken";
  }}
/>
```

The tag shows as a pending chip until the answer arrives, then becomes a normal tag, or is dropped with the reason as the error and the text back in the input. A pending tag counts towards duplicates and `maxTags`, can be cancelled with its button, and never reaches `onChange` or the form before it passes. Details are in the [API reference](../reference/api.md#how-does-asynchronous-validation-work).

Every prop is in the [API reference](../reference/api.md#creating-limiting-and-validating-tags).
