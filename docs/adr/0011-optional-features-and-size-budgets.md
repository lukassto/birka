# 0011: Optional features carry their own weight, and the size budgets

Status: accepted, 2026-12-02.

## Context

The base import had a budget of 16 kB (minified, gzip, React excluded). Reordering, undo, asynchronous validation, quoted paste, the windowed list, the popup portal, recent tags, grouped suggestions, rich option content and form integration were added on top of it, and the base grew to 20.07 kB. The headless entry measured 16.8 kB against 15 kB and the core entry 9.8 kB against 8.5 kB.

Measured with `pnpm size` (size-limit, all dependencies bundled) and a per-module breakdown of a rolldown bundle of `dist/index.js`.

## Decision

Code that only some users run is a feature behind its own entry point, registered through `features`. The base keeps what every tags input with autocomplete needs.

| Change | Effect on the base (gzip) |
|---|---|
| Default values are single exports in `src/core/defaults.ts`, read through a namespace import. A bundle keeps only the values it reads, inlined. `DEFAULTS` stays as one object for the public API. | about 0.3 kB |
| The default catalog holds the base texts only. A feature brings its English texts (`Feature.messages`). | about 0.2 kB |
| Grouped suggestions moved to `birka/groups`: the grouping function, the section markup and the group prop getters. | about 0.65 kB |
| The popup portal moved to `birka/portal`: top layer handling, scripted placement and the theme copy. | about 1.45 kB |

`groups`, `getGroup`, `maxPerGroup`, `tag.group` and `portal` do nothing without their feature, and development builds say which import is missing. This is the same contract as `reorderable` and `history`.

The budgets in `.size-limit.json` after these changes:

| Entry | Before | Measured | Budget |
|---|---|---|---|
| `birka` (styled component) | 16 kB | 17.8 kB | 18 kB |
| `birka/headless` | 15 kB | 16.07 kB | 16.2 kB |
| `birka/core` | 8.5 kB | 9.28 kB | 9.4 kB |
| `birka/async-validate` | 1.6 kB | 2.24 kB | 2.3 kB |
| `birka/groups` | new | 1.9 kB | 2 kB |
| `birka/portal` | new | 1.95 kB | 2.5 kB |

The measured values include about 0.35 kB of fixes made after the split: tags keep their identity in a controlled value, an outside change of a controlled value clears stale selection and history, a Promise verdict without the feature is rejected, the limit handling for `replace-last`, and a fast path that folds plain ASCII labels so the first keystroke over 50,000 suggestions stays within a frame. The move buttons and their icons moved into `birka/reorder` in the same pass.

The three base budgets are raised and not met at their old values. What is left in the base is behaviour that is on by default or switched by a plain prop: editing tags (about 0.5 kB), quoted paste (about 0.25 kB), pending tags in the commit pipeline (about 0.2 kB), recent tags (about 0.15 kB), render props for icons and status rows (about 0.25 kB), and the icons of the tag buttons (about 0.3 kB). Moving these out as well would bring the base to about 16 kB, at the price of five more features to register for behaviour that people expect from a prop. That trade was not taken here. Each of them can still move behind an entry point later without touching the others.

`birka/async-validate` grew because an edited tag is now checked asynchronously like a new one, accepted tags keep their entry order, and `commit()` waits for the running checks. All of that lives in that entry.

The stylesheet is published without its comments and line breaks (`tsdown.config.ts`). The comments explain the rules to maintainers and were a quarter of the gzipped file. That keeps it under its 4,000 byte budget with the plain-colour fallback for browsers without `light-dark()`.

## Addendum: The state reducer

`stateReducer` is a feature behind `birka/state-reducer`, with a budget of 2.4 kB (measured 2.23 kB). Inside the base it would have cost about 2.2 kB for every user: the function itself is one call, but keeping the events true to an overridden change (rebuilt `add`, `remove` and `change` events, announcements, undo steps, checks of what came back) is most of the code. The limit for the base was about 0.3 kB. The base passes the option on to the reducer configuration and names the missing import in development: 40 bytes in `birka` (17.84 kB of 18 kB) and 50 bytes in `birka/headless` (16.12 kB of 16.2 kB). No base budget moved.

## Addendum: Scanning long suggestion lists

Typing over 50,000 suggestions held frames for more than 100 ms in Firefox on a small machine. Every keystroke looked each label up in a `WeakMap`, built about eight short-lived objects per hit and folded the labels of all hits a second time for the create row. The scan now reads the folded labels of a list by position, finds a hit without allocating, shares one match between labels that are hit at the same place and tells the create row whether a label equals the query. A keystroke that hits all 50,000 labels takes about a fifth of the time in the ranking.

This is the matching that every user runs, so it cannot move behind an entry point. It costs 0.22 kB, and the three base budgets move by 0.2 kB:

| Entry | Before | Measured | Budget |
|---|---|---|---|
| `birka` (styled component) | 18 kB | 18.12 kB | 18.2 kB |
| `birka/headless` | 16.2 kB | 16.38 kB | 16.4 kB |
| `birka/core` | 9.4 kB | 9.53 kB | 9.6 kB |

## Consequences

- Breaking for users of grouped suggestions and of `portal`: add `features={[groups]}` or `features={[portal]}`. The group prop getters moved from the hook result to `birka/groups` and take the hook result as their first argument. `groupOptions` and `toSections` moved from `birka/core` and `birka/headless` to `birka/groups`.
- A message of a feature that is not registered formats to an empty string and warns in development.
- A new optional capability starts as a feature with its own budget line. The base budgets only move with an entry in this record.
