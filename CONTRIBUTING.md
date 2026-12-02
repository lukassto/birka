# Contributing

Thanks for helping. birka is a form control that people rely on with a keyboard and a screen reader, so small, well-tested changes are preferred.

## Setup

```sh
node --version        # 22.14 or newer
corepack enable       # picks the pnpm version from package.json
pnpm install
pnpm check
uvx pre-commit install --hook-type pre-commit --hook-type commit-msg   # or: prek install
```

## Commits and pull requests

- Use [Conventional Commits](https://www.conventionalcommits.org/): `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `build`, `ci`, `chore`. Mark breaking changes with `!`.
- PRs are squash-merged. The PR title becomes the commit message, so it must follow the format. CI checks it, and commitlint checks commits locally.
- Sign off your commits (`git commit -s`). The project uses the Developer Certificate of Origin, no CLA.
- Releases are cut by release-please from the commit types. See [how releases work](docs/how-to/release.md).

## Checks

`pnpm check` runs what CI runs for one Node version: lint, typecheck, unit and component tests, build, publint, attw, size budget, knip and the check of the packed files. CI adds a Node matrix, a React 18 job, the end-to-end tests against the packed tarball, `pnpm audit`, spelling, links and the prose rules.

## Rules

- New behaviour comes with tests. Pure logic goes into `src/core` and gets unit tests without a DOM.
- Keep `docs/reference/api.md` in step with the code. It is the single source for the public API.
- Accessibility changes need a test and, for new interaction patterns, a note in [accessibility](docs/reference/accessibility.md) about how it was checked.
- No new runtime dependencies. Open an issue first if you think one is needed.
- Comments are code: keep them true and explain why, not what.
- Docs use sentence-case headings, no em dashes and no spaced en dashes.

## Security issues

Do not open a public issue for vulnerabilities. See [SECURITY.md](SECURITY.md).
