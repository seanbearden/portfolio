## Summary

<!-- 1-3 bullets on what changed and why -->

## Changeset

<!-- Per AGENTS.md, every PR that ships code needs a changeset.
Run `npx changeset` from the repo root (not `site/`; that names the wrong package) and commit the generated file.
Skip rules: workflows-only, infra-only, scripts-only, docs-only changes don't need one. -->

- [ ] Added `.changeset/*.md`, OR
- [ ] N/A — change is workflows / infra / scripts / docs only

## Test plan

<!-- How was this verified? Build pass? Tests added? UI checked in browser? -->

- [ ] `cd site && npm run build` passes
- [ ] `cd site && npm test` passes (or N/A)
- [ ] `cd guide && ruff check . && pytest` passes (or N/A)
- [ ] Manually verified in browser (or N/A)
