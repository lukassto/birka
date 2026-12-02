# Contributing

Thanks for helping. birka is a form control that people rely on with a keyboard and a screen reader, so small, well-tested changes are preferred.

## Setup

```sh
node --version        # a current 22 or 24
corepack enable       # picks the pnpm version from package.json
pnpm install          # also installs the git hooks
pnpm check
```

`pnpm install` installs the pre-commit, commit-msg and pre-push hooks of `.pre-commit-config.yaml` when `prek`, `pre-commit` or `uvx` is on your path. It prints one line when it cannot, and the install still succeeds. `pnpm hooks:install` installs them by hand and fails with the reason. The plain command is `uvx pre-commit install --hook-type pre-commit --hook-type commit-msg --hook-type pre-push`, or `prek install`. Every clone and every git worktree with its own hooks directory needs them: the hooks run the spell check, the secret scan, the formatter and commitlint, which CI repeats, and the pre-push hook runs the [preflight](#preflight). Do not skip them with `--no-verify`.

Use the latest patch release of Node 22 or 24. The published package supports Node 22 and newer, but the website under `demo/` is built with Astro, which needs Node 22.23.4 or newer, and `pnpm lint:demo` and `pnpm check:all` run it.

## Commits and pull requests

- Use [Conventional Commits](https://www.conventionalcommits.org/): `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `build`, `ci`, `chore`. Mark breaking changes with `!`.
- Nobody pushes to `main`. Every change has its own short-lived branch and one pull request into `main`.
- PRs are squash-merged, there is no other merge method. The PR title becomes the commit message on `main`, so it must follow the format. CI checks it, and commitlint checks commits locally.
- `main` accepts a pull request only when the `gate` check is green and the branch is up to date with `main`.
- Run `pnpm preflight` before you open a pull request, see [Preflight](#preflight).
- Sign off your commits (`git commit -s`). The project uses the Developer Certificate of Origin, no CLA.
- Releases are cut by release-please from the commit types. See [how releases work](docs/how-to/release.md).

## Checks

`pnpm check` runs what CI runs for one Node version: lint, typecheck, unit and component tests, build, publint, attw, size budget, knip and the check of the packed files. CI adds a Node matrix, a React 18 job, `pnpm audit`, spelling, links and the prose rules. The end-to-end tests run on a pull request only when `src/`, `demo/`, `e2e/`, the scripts or the lockfile changed, and in Chromium only; the workflow `e2e-full` runs all three browsers and the frame time specs every night and on demand, and opens an issue when it fails. The run on `main` after a merge does not repeat them.

`pnpm check:all` adds the website under `demo/`: lint, typecheck and knip over both workspaces. Run it after a change under `demo/`.

### Do the checks work in a fresh clone?

Yes. Every command works right after `pnpm install`, with no earlier build and in any order. The website is linted and type-checked against files that are not in git: the packed library in `demo/node_modules/birka`, the measured sizes in `demo/src/data/measured.json`, the docs copied into `demo/src/content/docs` and the Astro types in `demo/.astro`. `pnpm demo:prepare` creates all of them. `pnpm lint:demo`, `pnpm typecheck:demo`, `pnpm check:all`, `pnpm demo:dev` and `pnpm demo:build` run it themselves, and the pre-commit hook runs it before eslint when a commit touches a script under `demo/`. Run `pnpm demo:prepare` by hand only when your editor shows unresolved types in `demo/`.

The end-to-end tests need the built site and the browsers:

```sh
pnpm demo:build
pnpm exec playwright install
pnpm e2e
```

The frame time specs (`e2e/popup-virtual-perf.spec.ts`) need a quiet machine. The nightly `e2e-full` workflow runs them alone with one worker, after the other specs. If they fail locally while the machine is busy, run `pnpm e2e --grep popup-virtual-perf --workers=1`.

`pnpm check:docs` runs the `docs` job of CI: the dash rule, `vale README.md CONTRIBUTING.md SECURITY.md SUPPORT.md docs`, `typos` and `lychee --offline --include-fragments README.md docs`. These tools live outside of pnpm. Vale and typos run through `uvx` when they are not installed. lychee has to be installed, and the command names the step as skipped when it is missing. It checks the working tree as it is, while `pnpm preflight` runs the same job in a clean checkout.

## Preflight

`pnpm preflight` repeats the CI gate before anything is pushed. It exists because a check in the working tree can pass for the wrong reason: a build that is still there, a file that is not committed, a tool that only your machine has.

```sh
pnpm preflight          # check and docs jobs, under a minute
pnpm preflight --full   # all jobs: adds React 18, the end-to-end tests and the high-run property tests
```

### What does it run?

It reads the `run` steps of the `check`, `react-18` and `e2e` jobs from `.github/workflows/ci.yml` and runs them in the same order, so the two cannot differ. The `docs` job consists of actions, so the preflight runs the same tools with the arguments from the workflow: the dash check, `vale`, `typos` and `lychee`. `vale` and `typos` start through `uvx` when they are not installed, `lychee` through its Docker image. A tool that cannot start is reported as skipped in capital letters, never as passed.

### What is the clean room?

Every job gets a fresh checkout in a temp directory, made from a git archive: no `node_modules`, no `dist`, no untracked and no ignored file. The dependencies are installed with `pnpm install --frozen-lockfile`, as on CI. A manual run checks the working tree with your uncommitted changes to tracked files. The pre-push hook checks the commit that is pushed. `--ref <commit>` checks any other commit. Untracked files are listed in a warning, because CI will not see them either.

### Where does `--full` run?

With Docker running, the jobs run in the Playwright image of the installed Playwright version, on Linux and with Node 24 (`--node 22` for the other version of the CI matrix). The snapshot is copied into the container, nothing of the working tree is mounted. The container gets four cores, as a CI runner has, so Playwright starts the same number of workers. On an Apple silicon machine the container is `linux/arm64` while CI is `linux/amd64`: timing can still differ, so a red end-to-end spec in the container is read first and compared with CI before it is called a defect. Without Docker the jobs run on your machine and a warning says so: fonts and browsers then differ from CI. `--host` forces that. `--jobs check,e2e` picks jobs, `--keep` keeps the temp directory.

### How are the property tests seeded?

Every test run picks one random seed for all fast-check properties and prints it in its first lines, with the command that repeats the run: `FC_SEED=<seed> pnpm test`. On CI the line is also in the job summary. A pull request runs the default of 100 cases per property. `pnpm preflight --full` runs 5,000 per property, and the `nightly` workflow 50,000. A red night opens an issue with the seed. `FC_NUM_RUNS=<count>` sets the count for any run.

### Is it a hook?

Yes. The pre-push hook runs the fast variant on every `git push`. `pnpm install` installs it with the other hooks, see [Setup](#setup). Run `pnpm preflight --full` yourself before a pull request that touches `src/`, `demo/` or `e2e/`.

## Rules

- New behaviour comes with tests. Pure logic goes into `src/core` and gets unit tests without a DOM.
- Keep `docs/reference/api.md` in step with the code. It is the single source for the public API.
- Accessibility changes need a test and, for new interaction patterns, a note in [accessibility](docs/reference/accessibility.md) about how it was checked.
- No new runtime dependencies. Open an issue first if you think one is needed.
- Comments are code: keep them true and explain why, not what.
- Docs use sentence-case headings, no em dashes and no spaced en dashes.

## Security issues

Do not open a public issue for vulnerabilities. See [SECURITY.md](SECURITY.md).
