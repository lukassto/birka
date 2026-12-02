# 0001: React only, ESM only

Status: accepted, 2026-12-02.

## Context

A small library gains little from a framework-agnostic core plus bindings: a second package doubles the release and test surface. Dual ESM and CommonJS publishing used to be required, but Node 22.12 and newer can `require()` ESM.

## Decision

birka is a React package with `react` and `react-dom` as peers (`^18.2.0 || ^19.0.0`), has no runtime dependencies and ships ESM with types. The pure `core` module has no React import, so a split stays possible later if a second framework is requested.

## Consequences

- One package to release and test. React 18 is covered by a CI job.
- Projects that still need CommonJS through an older toolchain must use a bundler or a dynamic import. If that turns out to matter, a CommonJS build can be added and checked with attw.
