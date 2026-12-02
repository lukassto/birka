# 0008: Combobox role on the input, tags outside the listbox

Status: accepted, 2026-12-02.

## Context

A tags input has two collections: the suggestions and the selected tags. Modelling the tags as options of the same listbox misleads assistive technology, and moving DOM focus into the list breaks typing.

## Decision

`role="combobox"` sits on the text input with `aria-autocomplete="list"` and `aria-activedescendant` for the highlighted option. Selected tags are a separate labelled list with one remove button each, in a roving tabindex group. Inline completion (`aria-autocomplete="both"`) is not offered.

## Consequences

- Matches the editable combobox pattern in the Authoring Practices.
- The listbox is always rendered and `hidden` while closed, and `aria-controls` stays on the input, as in the Authoring Practices example. A test covers it, so it can change with that guidance.
