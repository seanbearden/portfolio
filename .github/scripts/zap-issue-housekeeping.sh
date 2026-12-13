#!/usr/bin/env bash
# Keep at most one open issue per ZAP scan type.
#
# Usage: zap-issue-housekeeping.sh "<issue title>"
# Env:   GH_TOKEN (github.token with issues: write), REPO (owner/name)
#        DRY_RUN=1 prints what would change without writing.
#
# Why this exists: zaproxy/action-* only reuses an open issue when it can
# download the previous run's report artifact. When it can't (artifact
# expired after 90 days, or named differently), it opens a NEW issue and
# leaves the old one open. Accepted WARNs (see AGENTS.md) fire on every
# scan, so the action never closes an issue on its own either. Without this
# step the tracker collects one stale duplicate per quarter or per deploy.
#
# This step labels the newest issue `security` and closes the older ones as
# superseded. It runs on github.token, lists issues through the REST API
# (the search API can lag behind an issue created seconds earlier), and
# never fails the job: a hiccup here must not turn a green deploy red.
set -uo pipefail

TITLE="${1:?issue title required}"
: "${REPO:?REPO required}"
DRY_RUN="${DRY_RUN:-0}"

warn() { echo "::warning::zap-issue-housekeeping: $*"; }

if ! issues=$(gh api "repos/${REPO}/issues?state=open&per_page=100&sort=created&direction=desc"); then
  warn "could not list issues; skipping."
  exit 0
fi

# Newest first. Only issues the scan action itself opened, exact title match.
mapfile -t nums < <(jq -r --arg title "${TITLE}" '
  .[]
  | select(.pull_request | not)
  | select(.user.login == "github-actions[bot]" and .title == $title)
  | .number' <<<"${issues}")

if [[ ${#nums[@]} -eq 0 ]]; then
  echo "No open \"${TITLE}\" issue; nothing to do."
  exit 0
fi

keep="${nums[0]}"
echo "Standing issue: #${keep}"
if [[ "${DRY_RUN}" == "1" ]]; then
  echo "[dry-run] would label #${keep} security"
else
  gh api -X POST "repos/${REPO}/issues/${keep}/labels" -f 'labels[]=security' >/dev/null \
    || warn "could not label #${keep}."
fi

for old in "${nums[@]:1}"; do
  echo "Closing #${old} as superseded by #${keep}"
  [[ "${DRY_RUN}" == "1" ]] && continue
  gh api -X POST "repos/${REPO}/issues/${old}/comments" \
    -f body="Superseded by #${keep}, the newest report for this scan. Closing so one issue tracks it." >/dev/null \
    || warn "could not comment on #${old}."
  gh api -X PATCH "repos/${REPO}/issues/${old}" -f state=closed -f state_reason=not_planned >/dev/null \
    || warn "could not close #${old}."
done
exit 0
