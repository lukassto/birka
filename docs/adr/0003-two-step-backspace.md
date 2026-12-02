# 0003: Backspace selects first, then removes

Status: accepted, 2026-12-02.

## Context

Backspace in an empty field removing the last tag at once is common, and it loses data on a stray key press. The WAI-ARIA Authoring Practices have no tags example. React Aria's `TagGroup` requires focus on the group.

## Decision

The first Backspace at caret position 0 selects the last tag and announces it. The second removes it. `backspaceRemovesImmediately` restores the one-step behaviour.

## Consequences

- Accidental deletion is harder. Users who expect one step press twice.
- The default can be changed per field with `backspaceRemovesImmediately`.
