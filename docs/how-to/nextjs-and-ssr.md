# Use birka with Next.js and server rendering

This page shows how to use birka in frameworks that render on the server.

## Does it need a client boundary?

Yes. The component and hook use state and effects, so import them from a file that starts with `'use client'`, or from a client component. birka's built files that use React state keep the directive.

```tsx
"use client";

import { TagsInput } from "birka";
import "birka/styles.css";
```

## Is the output the same on server and client?

Ids come from `useId`, nothing reads `window` or `document` during render, and no random values are generated in render. A hydration mismatch is therefore a bug, please report it with your framework and React versions.

## Where do I import the stylesheet?

In the layout or in the client component, depending on your framework. In Next.js App Router, a global import in the root layout works.

## How do I submit to a Server Action?

Set `name` and leave the component uncontrolled. The hidden inputs are in the server-rendered HTML, so the action receives the tags as `FormData`. The recipe with `useActionState` is in [use birka in forms](forms.md#how-do-i-use-a-server-action-or-a-form-action).
