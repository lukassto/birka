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

The frame time specs (`e2e/perf`) are not part of `pnpm e2e`. Run them with `pnpm e2e:perf` on a quiet machine. They need the browsers, but not the built site.

The prose checks of the `docs` job use tools outside of pnpm: `vale README.md CONTRIBUTING.md SECURITY.md SUPPORT.md docs`, `typos` and `lychee --offline --include-fragments README.md docs`.

## Tests that may differ between runs

A check of the gate gives the same result for the same commit, on every machine and at every attempt. `pnpm check`, `pnpm test` and `pnpm e2e` hold only tests of that kind. Two kinds of tests cannot promise it. They run outside of the gate and report a failure through an issue:

| Tests | Why the result may differ | Where they run |
|---|---|---|
| Property tests with a random seed and 50,000 cases per property | Every run generates new input | `nightly` workflow, every night |
| Frame time specs in `e2e/perf` | They measure wall clock time on a shared machine | `perf` workflow, after every merge to `main` and every night |

Nothing else may differ between runs. In the gate the property tests use the fixed seed from `tests/support/property-settings.ts`, which is the one switch for generated values:

```sh
pnpm test                                   # the fixed seed, as in the gate
FC_SEED=random pnpm test                    # a new seed, printed in the first line
FC_SEED=991236904 FC_NUM_RUNS=50000 pnpm test   # repeat a run from its printed line
```

The fixed seed means that a pull request tests 100 known cases per property and finds no new ones. New input is the task of the nightly run, which tries 500 times as many cases as one run of the gate. A counterexample it finds is fixed together with a plain unit test of that input.

### How to make a test deterministic

- **Generated values.** Use fast-check and never pass `seed` to `fc.assert`: the seed comes from the switch above. A property that needs more than 100 cases asks for them with `atLeastRuns` from `tests/support/property.ts`. No `Math.random()` and no current date in a test.
- **Waiting.** No fixed sleeps: no `page.waitForTimeout` and no `setTimeout` to let something finish. In Playwright wait for the state itself with a retrying assertion (`await expect(locator).toHaveText(...)`), with `expect.poll` for a computed value or with `expect(...).toPass()` for a group of steps. A value that was read once with `textContent()` or `page.evaluate` and then compared is a race as long as the page is still working. The one fair use of a fixed wait is to show that something does not happen, for example that no tag arrives after a cancelled check: such a wait cannot make a test fail on a slow machine. A fake clock is still the better tool for it.
- **Timers.** A debounce, a delay or a timeout in the code under test runs on a fake clock: `vi.useFakeTimers()` with `vi.advanceTimersByTime` in Vitest, `page.clock` in Playwright.
- **Environment.** A test sets what it depends on: viewport, color scheme, reduced motion, locale, time zone. A spec that measures a layout waits for `document.fonts.ready` and does not depend on a font of the machine.
- **Speed of the machine.** No assertion on elapsed time in the gate. A timeout is there to end a hang, not to state how long something takes. A measurement belongs in `e2e/perf`, with at least 30 samples, a percentile instead of the single worst value, and a limit with a stated margin over what was measured.
- **Shared state.** Every test builds its own state and passes alone, in any order and next to any other test.
- **Network.** No request to a host outside of the test.
- **No retries.** `retries: 0` stays. A test that fails one time in twenty has a cause in the test or in the code. Measure it, then fix the cause.

### How often does a test fail?

The `flake census` workflow answers that with data. Start it by hand on a branch, with the commit to test as `ref`. It repeats the unit tests, the end-to-end tests and the frame time specs up to ten times on that commit and writes a table to the summary of the run: per test and browser, in how many runs it failed, with the first line of the error.

`pnpm flake:report` builds the same table from reports on your machine:

```sh
PLAYWRIGHT_JSON_OUTPUT_FILE=reports/flake/run-1/e2e.json pnpm e2e --reporter=json,list
PLAYWRIGHT_JSON_OUTPUT_FILE=reports/flake/run-2/e2e.json pnpm e2e --reporter=json,list
pnpm flake:report reports/flake
```

It also reads the downloaded artifacts of a census (`gh run download <run id> --dir reports/flake`) and reports of the Vitest JSON reporter.

## Rules

- New behaviour comes with tests. Pure logic goes into `src/core` and gets unit tests without a DOM.
- Keep `docs/reference/api.md` in step with the code. It is the single source for the public API.
- Accessibility changes need a test and, for new interaction patterns, a note in [accessibility](docs/reference/accessibility.md) about how it was checked.
- No new runtime dependencies. Open an issue first if you think one is needed.
- Comments are code: keep them true and explain why, not what.
- Docs use sentence-case headings, no em dashes and no spaced en dashes.

## Security issues

Do not open a public issue for vulnerabilities. See [SECURITY.md](SECURITY.md).
