# Evidence ledger

Every claim the site makes about Sean's work lives here, with a date and a source.
Pages, figures, the Guide, Fit Briefs, the resume PDF and `llms.txt` read from this
ledger instead of restating facts by hand.

The build fails (`site/src/integrations/ledger.ts`, run by `npm run build`) when:

- a number in a claim has no `figures` entry naming its source and the date it was checked;
- a claim or figure cites a source id that `sources.yaml` does not define;
- a field is missing, unknown or of the wrong type, an enum is misspelled, a date is malformed, or an id repeats.

A claim is kept off the site with `visibility: private`. There is no `private:` field; writing one fails the build.

A year standing alone (`2020`) is not a figure. A number glued to a word (`MAX-2-SAT`, `F29`) is not either.

## Files

| File | Holds |
|---|---|
| `sources.yaml` | Every source, by id: what it is, where it lives, when it was read |
| `work.yaml` | Employment since 2020, as general methods. No employer data, no private repo names |
| `ai-engineering.yaml` | GAIA Scrum, the Scientist role, agents, orchestration harnesses |
| `projects.yaml` | Public side projects and competitions |
| `research.yaml` | Physics research, publications, fellowships |

## Fields

```yaml
- id: kebab-case, unique across all files
  claim: One sentence the site may quote or shorten, never extend.
  period: { start: YYYY-MM, end: YYYY-MM | present }
  skills: [free-text tags]
  strength: production | shipped-demo | studied
  visibility: public | synthetic-only | private
  evidence: [source ids from sources.yaml]
  figures:            # required for every number in `claim`
    - value: "50%"    # exactly as written in the claim
      source: source-id
      as_of: YYYY-MM-DD
  notes: optional, never rendered
```

- `strength`: `production` ran in a real business or is published work; `shipped-demo` is public code or a
  public artifact anyone can inspect; `studied` is coursework, competitions or reading.
- `visibility`: `public` may appear anywhere; `synthetic-only` may be shown only as a general method or on
  synthetic data; `private` feeds private Fit Briefs at most and never renders on the site.

Sean's own words (`kind: sean-statement`) are the source of truth for copy about GAIA Scrum and the Scientist role.
Bump `version` in a file when its schema changes, not when claims are added.
