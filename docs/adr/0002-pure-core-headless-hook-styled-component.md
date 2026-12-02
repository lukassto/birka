# 0002: Pure core, headless hook, styled component

Status: accepted, 2026-12-02.

## Context

Tag inputs mix keyboard handling, selection, matching, async loading and rendering. Libraries that mix them are hard to test without a browser, and libraries that are headless only make every user write glue.

## Decision

Three layers: a pure `core` (reducer that returns state and effects, keymap, matching), a `react` layer with `useTagsInput`, and a `ui` layer with `TagsInput` built only from the hook. The reducer never calls callbacks and never touches the DOM. Each layer can be imported alone. `core` imports nothing from `react`, `ui` or `locales`; the English catalog lives in `core` and `birka/locales/en` re-exports it.

## Consequences

- Keyboard and selection rules are unit tests without a DOM.
- Users get a working component and can drop down to the hook.
- Anything the component does must be possible through the hook. `TagsInput` is composed only from `useTagsInput` and its prop getters.
