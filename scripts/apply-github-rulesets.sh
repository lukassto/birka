#!/usr/bin/env bash
# Shows or applies the branch rules in .github/rulesets/ and the merge settings that go with
# them. Without --apply it changes nothing: it prints the live state next to the files.
#
#   scripts/apply-github-rulesets.sh            compare only
#   scripts/apply-github-rulesets.sh --apply    create or update the rulesets and the settings
#
# Needs the GitHub CLI, signed in as an administrator of the repository.
set -euo pipefail

REPO="${GITHUB_REPOSITORY:-lukassto/birka}"
RULESET_DIR="$(cd "$(dirname "$0")/.." && pwd)/.github/rulesets"
APPLY=false
[ "${1:-}" = "--apply" ] && APPLY=true

# Squash only, and the pull request title is always the commit title. The default of GitHub
# takes the title of the commit when a pull request has one commit, which skips the title check.
# The body stays empty, so the history on main is one line per change with a link to the pull
# request. Auto-merge lets the owner queue a pull request: it merges once the checks are green.
SETTINGS=(
  -F allow_squash_merge=true
  -F allow_merge_commit=false
  -F allow_rebase_merge=false
  -F allow_auto_merge=true
  -F allow_update_branch=true
  -F delete_branch_on_merge=true
  -f squash_merge_commit_title=PR_TITLE
  -f squash_merge_commit_message=BLANK
)
SETTINGS_QUERY='{allow_squash_merge, allow_merge_commit, allow_rebase_merge, allow_auto_merge,
  allow_update_branch, delete_branch_on_merge, squash_merge_commit_title, squash_merge_commit_message}'

echo "Repository: $REPO"
echo "Live merge settings:"
gh api "repos/$REPO" --jq "$SETTINGS_QUERY"
echo "Wanted: ${SETTINGS[*]}"

for file in "$RULESET_DIR"/*.json; do
  name="$(jq -r .name "$file")"
  id="$(gh api "repos/$REPO/rulesets" --jq ".[] | select(.name == \"$name\") | .id")"
  echo
  if [ -n "$id" ]; then
    echo "Ruleset \"$name\" exists (id $id). Live rules compared with $file:"
    query='{enforcement, bypass_actors, conditions, rules}'
    diff <(gh api "repos/$REPO/rulesets/$id" | jq -S "$query") <(jq -S "$query" "$file") &&
      echo "No difference in the fields of the file." || true
    $APPLY && gh api --method PUT "repos/$REPO/rulesets/$id" --input "$file" --jq '"Updated: " + .name'
  else
    echo "Ruleset \"$name\" does not exist yet. It would be created from $file."
    $APPLY && gh api --method POST "repos/$REPO/rulesets" --input "$file" --jq '"Created: " + .name'
  fi
done

if $APPLY; then
  gh api --method PATCH "repos/$REPO" "${SETTINGS[@]}" --jq '"Settings updated: " + .full_name'
else
  echo
  echo "Nothing was changed. Run again with --apply to apply the files and the settings."
fi
