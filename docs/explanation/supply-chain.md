# Supply chain

This page explains how a birka release gets from a commit to npm, what is verified on the way, and what that does not prove.

## How is a release published?

1. Conventional Commits land on `main` through squash-merged pull requests.
2. release-please opens or updates a release pull request with the version and changelog.
3. Merging it creates the tag and the GitHub release.
4. The `publish` job runs in the `release` environment, installs from the lockfile, runs `pnpm check`, packs the tarball and runs `npm publish`.
5. A `verify-release` job installs the published version in a clean project and checks it.

There is no npm token. npm trusted publishing exchanges the workflow identity for a short-lived credential, and npm records a provenance statement automatically. Only the publish job has `id-token: write`. The setup steps are in [how releases work](../how-to/release.md).

## What is verified?

- Actions are pinned by commit SHA, and Renovate keeps them current with a seven day delay.
- Workflows run with empty default permissions, checkouts do not persist credentials, and zizmor lints the workflows.
- The packed file list is compared with an allow-list before publishing, and again on the published tarball.
- `npm audit signatures` verifies the registry signature and provenance of the published package.
- gitleaks scans the history, `pnpm audit` and dependency review check dependencies.

## What does this not prove?

Provenance says which workflow and commit produced the tarball. It does not say the code is correct or free of vulnerabilities. A compromised maintainer account or a malicious change that passes review would still produce a valid statement. birka has no runtime dependencies, which removes most of the risk that npm packages usually carry.
