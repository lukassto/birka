#!/usr/bin/env bash
# Opens an issue with the given title, or adds a comment to the open issue that has this title.
# For jobs that are not part of the gate (nightly property tests, frame times): a red run must
# reach a person without blocking a pull request. One open issue per title at a time.
#
#   GH_TOKEN=... scripts/ci/open-issue.sh "<title>" "<body>"
set -euo pipefail

title="$1"
body="$2"
repo="${GITHUB_REPOSITORY:?GITHUB_REPOSITORY is not set}"

existing="$(gh issue list --repo "$repo" --state open --search "\"$title\" in:title" --json number,title \
  --jq "map(select(.title == \"$title\")) | .[0].number // empty")"
if [ -n "$existing" ]; then
  gh issue comment "$existing" --repo "$repo" --body "$body"
else
  gh issue create --repo "$repo" --title "$title" --body "$body"
fi
