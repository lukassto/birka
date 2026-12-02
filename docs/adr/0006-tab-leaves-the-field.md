# 0006: Tab leaves the field

Status: accepted, 2026-12-02.

## Context

Some tag inputs use Tab to accept the highlighted suggestion. The Authoring Practices say Tab should move focus on, and trapping Tab hurts keyboard users.

## Decision

By default Tab moves focus, and the list closes on blur. `tabBehavior: "accept"` makes Tab select the highlighted option and keep focus. Tab is also not a default delimiter. If listed in `delimiters`, Tab accepts a highlighted option, else commits the draft.

## Consequences

- The default is the accessible one. Teams that prefer Tab to accept can opt in.
