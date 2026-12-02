# 0009: No form-associated custom element

Status: accepted, 2026-12-02.

## Context

A form-associated custom element with `ElementInternals` could replace the hidden inputs: `setFormValue` for the value, `setValidity` for `required`, `formResetCallback`, `formDisabledCallback` and `formStateRestoreCallback` instead of listening to the form. [ADR 0004](0004-hidden-inputs-for-forms.md) left the question open. The evidence, checked in December 2026:

- **Browser support.** Form-associated custom elements are Baseline Widely available since 2025-09-27: Chrome 77, Edge 79, Firefox 98, Safari 16.4 (web-features data, WebKit blog on ElementInternals). Support is no longer a reason against it.
- **Assistive technology.** WebKit bug 259124: a `<label for>` that points at a form-associated custom element is not announced by VoiceOver. birka's label points at a native `<input>`, which works everywhere.
- **React.** React 19 sets properties on custom elements. React 18, which birka supports, passes every prop as an attribute, so a value array would need a serialised attribute or a ref. On the server React renders a custom element as an unknown tag with its light DOM, and nothing runs until the element class is defined in the browser.
- **Server rendering.** The element is defined by JavaScript, so `customElements.define` is a module side effect that needs `window`. Until it ran, the element has no form value. Hidden inputs are part of the server-rendered HTML and submit before hydration and without JavaScript, which Server Actions rely on.
- **What birka would gain.** `formResetCallback` instead of a `reset` listener, `formDisabledCallback` for a disabled `<fieldset>`, and `formStateRestoreCallback` for browser history restore. The first has a working replacement, a native hidden input in a disabled fieldset is already left out by the browser, and the third is the only real gap.

## Decision

birka does not ship a form-associated custom element and does not use `ElementInternals`. The value stays in one hidden `<input>` per tag. `required` is a custom validity on the visible text input, set with `setCustomValidity` from the message catalog, which replaces the hidden `required` mirror input of ADR 0004. Reset is handled by a `reset` listener on the owning form, found through the `form` attribute where needed.

## Consequences

- The value submits from server-rendered HTML, with React 18 and 19, with Server Actions and with any form library that reads `FormData`.
- The browser focuses the real text input on a failed submit and anchors its message there. With the mirror input, focus ended on a hidden element in Chromium, Firefox and WebKit.
- A read-only or disabled field is not validated, as with native inputs.
- Tags are not restored by the browser's form state restoration after a history navigation. An application that needs it keeps the value in its own state.
- There is no validation before hydration. The server has to validate.
- The decision can change when React 18 leaves the peer range and the WebKit label bug is fixed. A custom element would then be a separate entry point, not a replacement.
