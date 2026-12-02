# Maintainer checklist for repository settings

This page lists the GitHub settings that the workflows and docs assume. The release-related ones are explained in [how releases work](release.md).

| Area | Setting |
|---|---|
| Merge | Squash only, title from the PR title, delete branch on merge, allow auto-merge. |
| Ruleset on `main` | Pull request required, status check `gate` plus `pr-title`, `secrets`, `zizmor`, linear history, no force push or deletion, conversation resolution, signed commits. |
| Ruleset on tags `v*` | No deletion, no update. |
| Security | Secret scanning with push protection, Dependabot alerts (Renovate opens the updates), private vulnerability reporting, code scanning through the `codeql` workflow, immutable releases when available. |
| Actions | Default token read-only, SHA pinning required, first-time contributor workflows need approval. |
| Environments | `release` with a required reviewer and `main` as the only deployment branch. `github-pages` for the demo. |
| Secrets | `RELEASE_PLEASE_TOKEN` on the repository. No npm token. |
| General | Issues and Discussions on, wiki and projects off. Social preview: upload `assets/logo/social-preview.png`. |
| Description | A tags input with autocomplete for React, built on the WAI-ARIA combobox pattern. |
| Topics | react, typescript, tags-input, autocomplete, combobox, accessibility, headless, npm-package |
