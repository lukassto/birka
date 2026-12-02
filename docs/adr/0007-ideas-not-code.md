# 0007: Take ideas, not code

Status: accepted, 2026-12-02.

## Context

Comparable libraries are MIT, ISC or Apache-2.0 licensed, and one has ambiguous licence metadata. Copying code would add notice duties and inherit their design choices.

## Decision

birka implements from the WAI-ARIA Authoring Practices, ARIA 1.2, and its own tests. Behaviour ideas from other libraries are fine and credited in the [comparison](../explanation/comparison.md). Code is not copied.

## Consequences

- The package has no third-party code, so the NOTICE file has nothing to list.
- A contributor who wants to adapt code from elsewhere opens an issue first.
