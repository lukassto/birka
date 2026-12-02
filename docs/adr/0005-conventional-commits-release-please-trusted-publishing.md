# 0005: Conventional Commits, release-please and trusted publishing

Status: accepted, 2026-12-02.

## Context

Versions and the changelog should come from the history, not from hand edits. npm publish tokens are long-lived secrets that leak.

## Decision

Commits and PR titles follow Conventional Commits, checked by commitlint and a workflow. release-please in manifest mode opens a release pull request. Merging it triggers a publish job in the `release` environment that uses npm trusted publishing (OIDC) and records provenance. semantic-release is the documented alternative.

## Consequences

- No npm token exists in the repository settings.
- The npm trusted publisher is bound to the file name `release.yml` and the environment name. Renaming either requires updating npm.
- The release pull request needs a token other than `GITHUB_TOKEN` to run CI.
- See [how releases work](../how-to/release.md).
