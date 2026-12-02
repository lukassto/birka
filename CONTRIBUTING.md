# Contributing

Thanks for helping. birka is a form control that people rely on with a keyboard and a screen reader, so small, well-tested changes are preferred.

## Setup

```sh
node --version        # a current 22 or 24
corepack enable       # picks the pnpm version from package.json
pnpm install
pnpm check
uvx pre-commit install --hook-type pre-commit --hook-type commit-msg   # or: prek install
```

Use the latest patch release of Node 22 or 24. The published package supports Node 22 and newer, but the website under `demo/` is built with Astro, which needs Node 22.23.4 or newer, and `pnpm lint:demo` and `pnpm check:all` run it.

## Commits and pull requests

- Use [Conventional Commits](https://www.conventionalcommits.org/): `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `build`, `ci`, `chore`. Mark breaking changes with `!`.
- PRs are squash-merged. The PR title becomes the commit message, so it must follow the format. CI checks it, and commitlint checks commits locally.
- Sign off your commits (`git commit -s`). The project uses the Developer Certificate of Origin, no CLA.
- Releases are cut by release-please from the commit types. See [how releases work](docs/how-to/release.md).

## Checks

`pnpm check` runs what CI runs for one Node version: lint, typecheck, unit and component tests, build, publint, attw, size budget, knip and the check of the packed files. CI adds a Node matrix, a React 18 job, the end-to-end tests against the packed tarball, `pnpm audit`, spelling, links and the prose rules.

`pnpm check:all` adds the website under `demo/`: lint, typecheck and knip over both workspaces. Run it after a change under `demo/`.

### Do the checks work in a fresh clone?

Yes. Every command works right after `pnpm install`, with no earlier build and in any order. The website is linted and type-checked against files that are not in git: the packed library in `demo/node_modules/birka`, the measured sizes in `demo/src/data/measured.json`, the docs copied into `demo/src/content/docs` and the Astro types in `demo/.astro`. `pnpm demo:prepare` creates all of them. `pnpm lint:demo`, `pnpm typecheck:demo`, `pnpm check:all`, `pnpm demo:dev` and `pnpm demo:build` run it themselves, and the pre-commit hook runs it before eslint when a commit touches a script under `demo/`. Run `pnpm demo:prepare` by hand only when your editor shows unresolved types in `demo/`.

The end-to-end tests need the built site and the browsers:

```sh
pnpm demo:build
pnpm exec playwright install
pnpm e2e
```

The frame time specs (`e2e/popup-virtual-perf.spec.ts`) need a quiet machine. CI runs them alone with one worker, after the other specs. If they fail locally while the machine is busy, run `pnpm e2e --grep popup-virtual-perf --workers=1`.

The prose checks of the `docs` job use tools outside of pnpm: `vale README.md CONTRIBUTING.md SECURITY.md SUPPORT.md docs`, `typos` and `lychee --offline --include-fragments README.md docs`.

## Rules

- New behaviour comes with tests. Pure logic goes into `src/core` and gets unit tests without a DOM.
- Keep `docs/reference/api.md` in step with the code. It is the single source for the public API.
- Accessibility changes need a test and, for new interaction patterns, a note in [accessibility](docs/reference/accessibility.md) about how it was checked.
- No new runtime dependencies. Open an issue first if you think one is needed.
- Comments are code: keep them true and explain why, not what.
- Docs use sentence-case headings, no em dashes and no spaced en dashes.

## Security issues

Do not open a public issue for vulnerabilities. See [SECURITY.md](SECURITY.md).
