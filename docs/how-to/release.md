# How releases work and how to set them up

This page explains the release flow, why it uses release-please, and the one-time manual steps that cannot live in the repository: the npm package, the trusted publisher, a token for the release pull request, the `release` environment and the repository settings.

## What is the flow?

1. Every commit and PR title is a [Conventional Commit](https://www.conventionalcommits.org/). commitlint checks commits in pre-commit, and the `pr-title` workflow checks the squash title.
2. On every push to `main`, `release.yml` runs release-please. It opens or updates a release pull request that bumps `package.json` and `CHANGELOG.md`.
3. You review and merge the release pull request. The merge creates the tag `vX.Y.Z` and a GitHub release.
4. In the same workflow run, the `publish` job waits for approval of the `release` environment, runs `pnpm check`, packs the tarball and publishes it with `npm publish`. npm trusted publishing needs no token and records provenance.
5. The `verify-release` job installs the published version in a clean project and checks signatures, tarball contents and a server render. It can also run alone from the Actions tab for any tag.

Before 1.0, `feat` bumps the minor version and `fix` the patch (`bump-minor-pre-major`). A `!` or a `BREAKING CHANGE` footer marks a breaking change.

## Why release-please and not semantic-release?

- **A review step.** release-please puts the version and changelog into a pull request first. A human sees what will be published and can edit the changelog. semantic-release publishes on every qualifying push.
- **One package, manifest mode.** The repository has one package. Manifest mode records the last released version in a file, so the state is visible in git.
- **Less to maintain around it.** The release PR approach fits the squash-merge and Conventional Commit rules the project uses anyway, and it needs no plugin chain.

semantic-release is the documented alternative. It fits if you want fully automatic releases with no release pull request. To switch, replace the `release-please` job with a semantic-release step, keep the `publish` job's permissions, and remove the two release-please files. The trusted publisher configuration on npm stays the same as long as the workflow file name does.

## One-time setup

### 1. Check the package name

```sh
npm view birka
```

A 404 means the name is free. npm can still reject a name that is too similar to an existing one, so try `npm publish --dry-run` early.

### 2. Create the package on npm

A trusted publisher is configured per package. If npm does not let you configure one before the package exists, publish a placeholder once by hand (for example `0.0.1`, with your 2FA), because release-please starts at `0.1.0`. A manual publish carries no provenance, which is fine for the placeholder.

### 3. Configure the trusted publisher

On npmjs.com open the package, then Settings, then Trusted Publisher, and enter:

| Field | Value |
|---|---|
| Provider | GitHub Actions |
| Owner | `lukassto` |
| Repository | `birka` |
| Workflow filename | `release.yml`, exactly, with the extension |
| Environment | `release` |

npm does not validate the entry when you save it, so a typo only shows up as an authentication error (`ENEEDAUTH`) at publish time. All fields are case-sensitive. The `npm trust` command can set the same configuration from the terminal, see the [npm documentation](https://docs.npmjs.com/trusted-publishers).

Also:

- `repository.url` in `package.json` must match the GitHub repository exactly, `git+https://github.com/lukassto/birka.git`.
- Trusted publishing needs GitHub-hosted runners, npm 11.5.1 or newer and Node 22.14 or newer. This is a requirement of the publish tooling, not of the package: `engines.node` stays at `>=22` for users. The publish job uses Node 24 and checks both versions before it builds.
- In the package settings, set publishing access to require two-factor authentication and disallow tokens.
- Decide whether the trusted publisher may publish directly or only stage. A solo project can allow direct publishing.

### 4. Create a token for release-please

Pull requests created with the default `GITHUB_TOKEN` do not start other workflows, so the required `gate` check would never run on the release pull request. Create a fine-grained personal access token or a GitHub App token with read and write access to contents and pull requests on this repository, and store it as the repository secret `RELEASE_PLEASE_TOKEN`. A GitHub App avoids tying the token to a person. Without the secret, the workflow falls back to `GITHUB_TOKEN` and the release pull request needs a manual re-run of the checks.

### 5. Create the `release` environment

In Settings, then Environments, create `release`. Add yourself as a required reviewer and limit deployment branches to `main`. The publish job is the only job that can reach the npm trust relationship, and it pauses here until you approve.

### 6. Set the repository settings

- Allow squash merge only, use the PR title as the commit title, delete branches on merge.
- Add a ruleset for `main`: require a pull request, require the status checks `gate` and `conventional` (the title check), require branches to be up to date, require linear history, block force pushes and deletion, require conversation resolution.
- Both are in the repository: `.github/rulesets/main.json` holds the ruleset, and `scripts/apply-github-rulesets.sh` compares it and the merge settings with the live state. It changes something only with `--apply`.
- Add a tag ruleset for `v*` that blocks deletion and updates.
- Turn on secret scanning with push protection, Dependabot alerts, private vulnerability reporting and, if available, immutable releases.
- In Actions settings, set the default token to read-only and require SHA pinning.
- Enable GitHub Pages with the source set to GitHub Actions, for the demo.
- Install the Renovate GitHub App for the repository.

## What if a release fails?

- `ENEEDAUTH` at publish: the workflow file name, owner, repository or environment on npm does not match. Fix the entry on npm and re-run the job.
- The release pull request has no checks: `RELEASE_PLEASE_TOKEN` is missing or lacks permissions.
- The tag exists but nothing is on npm: re-run the `publish` job from the Actions tab. Do not delete the tag.
