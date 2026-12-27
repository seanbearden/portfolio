# Weekly changelog draft

Every Monday, or when you press **Run workflow** on the
[Weekly changelog draft](https://github.com/seanbearden/portfolio/actions/workflows/weekly-changelog.yml) action:

1. It lists the pull requests merged to `main` since the most recent `v*` tag.
2. It sends their titles, bodies and labels, and any changeset they came with, to the Claude API.
3. It checks the reply in code, then opens a draft pull request, `draft the weekly changelog`, with the
   entries as `.changeset/` files. The description shows the resulting version and the whole section.

It never merges, tags or marks anything ready. Merging the draft only updates the usual
`release: version packages` pull request; the site changes when you merge that one.

There is no pull request in a week when nothing merged, or when every change already has a clear entry.
A draft you have edited is left alone. A draft that a release has overtaken is closed.

## Setup, once

Add an Anthropic API key as the repository secret `ANTHROPIC_API_KEY`
([add it here](https://github.com/seanbearden/portfolio/settings/secrets/actions/new)). Without it, a run that has
something to draft fails and says so.

## Changing it

- `config.yaml`: the model, its effort and the prompt. No code changes needed.
- `lib.mjs`: which pull requests count, what a reply must satisfy, and the files it becomes.
- `draft.mjs`: the calls to git, GitHub and Claude.

```bash
npm ci                                            # repo root
node --test scripts/changelog/*.test.mjs          # parser and checks, on fixtures/merged-pulls.json
node scripts/changelog/draft.mjs --request        # print what would be sent; calls no model (needs gh)
```

GitHub turns off scheduled workflows in a public repository after 60 days without activity; the Actions tab
has a button to turn it back on.
