# 0004: Hidden inputs for form values

Status: accepted, 2026-12-02.

## Context

Several tag libraries have no form value at all, or submit the draft text by accident. Native forms, server actions and `FormData` are common targets.

## Decision

With `name`, birka renders one hidden input per tag. The visible input has no name. `required` was first mirrored by a visually hidden required input. [ADR 0009](0009-no-form-associated-custom-element.md) replaced that mirror with a custom validity on the text input. `serialize` offers `json` and `csv` for a single field. Constraint validation through `ElementInternals` and a custom element is not used, see [ADR 0009](0009-no-form-associated-custom-element.md).

## Consequences

- `FormData.getAll(name)` returns the tags in order.
- A form-associated custom element was considered and rejected in [ADR 0009](0009-no-form-associated-custom-element.md).
