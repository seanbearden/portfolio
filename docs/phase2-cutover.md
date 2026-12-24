# Phase 2: beta, then cutover

The Astro site (`site/`) and the Guide service (`guide/`) went to a beta on
their own Cloud Run services first, then to production in one cutover release.
Sections 1 to 3 are the beta, which stays available for dry runs. Section 4 is
the cutover: what the PR changed, what to do by hand around the release, and
how to roll back. Every `gcloud` command needs `--account`; replace `YOU@EXAMPLE.COM`
with the account that owns the `bearden-portfolio` project.

## 1. One-time setup for beta (about 10 minutes, by hand)

1. **Create the Guide's runtime service account.** It may call Vertex AI and
   nothing else. Terraform has it (`google_service_account.guide`), but the
   state has known drift (the Cloud SQL resources were never applied), so
   apply only these two resources, or use the gcloud equivalent:

   ```bash
   # Terraform, targeted
   cd infrastructure
   terraform apply \
     -target=google_service_account.guide \
     -target=google_project_iam_member.guide_vertex

   # or gcloud
   gcloud iam service-accounts create portfolio-guide \
     --display-name="Portfolio Guide runtime" \
     --project=bearden-portfolio --account=YOU@EXAMPLE.COM
   gcloud projects add-iam-policy-binding bearden-portfolio \
     --member="serviceAccount:portfolio-guide@bearden-portfolio.iam.gserviceaccount.com" \
     --role="roles/aiplatform.user" --condition=None \
     --account=YOU@EXAMPLE.COM
   ```

2. **Enable Claude Haiku 5.5 in Vertex AI Model Garden** for the project
   (Console: Vertex AI, Model Garden, Claude Haiku 5.5, Enable). The API itself
   (`aiplatform.googleapis.com`) is already on.

3. **Tell the workflow which account to run the Guide as.** In the repo:
   Settings, Secrets and variables, Actions, Variables, add
   `GUIDE_SERVICE_ACCOUNT = portfolio-guide@bearden-portfolio.iam.gserviceaccount.com`.

### Running the Guide on the Anthropic API instead (until Vertex quota arrives)

A new Google Cloud billing account can start with zero quota for Claude on
Vertex, and the first quota request may be refused for 48 hours. Until it is
granted, the Guide can call the Anthropic API directly. Same model, same checks.

1. In the Anthropic Console, create a workspace for the Guide with a monthly
   spend limit, and an API key in it. A separate key means it can be revoked
   without touching anything else that uses the account.
2. Store the key in Secret Manager. The first command asks for the key without
   echoing it, so it never lands in shell history:

   ```bash
   gcloud services enable secretmanager.googleapis.com \
     --project=bearden-portfolio --account=YOU@EXAMPLE.COM

   read -rs KEY && printf '%s' "$KEY" | gcloud secrets create guide-anthropic-api-key \
     --data-file=- --replication-policy=automatic \
     --project=bearden-portfolio --account=YOU@EXAMPLE.COM; unset KEY

   gcloud secrets add-iam-policy-binding guide-anthropic-api-key \
     --member="serviceAccount:portfolio-guide@bearden-portfolio.iam.gserviceaccount.com" \
     --role="roles/secretmanager.secretAccessor" \
     --project=bearden-portfolio --account=YOU@EXAMPLE.COM
   ```

3. In the repo: Settings, Secrets and variables, Actions, Variables, add
   `GUIDE_BACKEND = anthropic`. Run **Deploy beta**.

To go back to Vertex, set `GUIDE_BACKEND` to `vertex` (or delete the variable)
and run **Deploy beta** again. To rotate the key, add a new secret version
(`gcloud secrets versions add guide-anthropic-api-key --data-file=-`) and
redeploy.

## 2. Deploy beta

Run the **Deploy beta (Astro site + Guide)** workflow (Actions tab, Run
workflow, pick the ref). It builds both images, deploys `portfolio-guide-beta`
and `portfolio-beta`, smoke-tests them and prints the URL. Production is not
touched, and re-running replaces the beta.

To put it on `beta.seanbearden.com`, repoint the domain mapping once. Check
where it points first (it was last used for the Squarespace cutover):

```bash
gcloud beta run domain-mappings list \
  --region=us-central1 --project=bearden-portfolio --account=YOU@EXAMPLE.COM
gcloud beta run domain-mappings delete --domain=beta.seanbearden.com \
  --region=us-central1 --project=bearden-portfolio --account=YOU@EXAMPLE.COM
gcloud beta run domain-mappings create --service=portfolio-beta \
  --domain=beta.seanbearden.com \
  --region=us-central1 --project=bearden-portfolio --account=YOU@EXAMPLE.COM
```

The CNAME already points at `ghs.googlehosted.com`, so only the certificate
has to re-issue (10 to 20 minutes for a subdomain). The `run.app` URL works
immediately and is enough for review.

## 3. Review on beta

- [ ] `/gaia-scrum` is a draft written from the Bayview article, your Scientist definition and your
  interview answers. Correct it, then remove the draft badge in `site/src/pages/gaia-scrum.astro`.
  Check the worked example (the verify step) and the ledger start date for GAIA Scrum.
- [ ] F3 (who decides what) and F4 (a GAIA week) are drafts. Correct them, then
      remove `draft` from `F03.astro` and `F04.astro`.
- [ ] Ask the Guide a few questions of your own, including ones it should
      refuse. Add the interesting ones to `guide/evals/cases.yaml`.
- [ ] Run the live eval and commit the result so `/evals` shows it:
      `cd guide && GUIDE_GCP_PROJECT=bearden-portfolio python -m evals.run live`
- [ ] Old URLs: a `/news/YYYY/M/D/slug` link redirects to the post; `/about/`
      and `/about.html` redirect to `/about`; unknown URLs return a real 404.
- [ ] Light and dark themes, phone width, keyboard only, reduced motion.
- [ ] Lighthouse on `/` and one post. Targets from the plan: LCP under 2 s,
      CLS under 0.05, no page over 150 KB of JavaScript before interaction.
- [ ] ZAP baseline against the beta URL (`zap-baseline.yml`, target input).
      Expected changes from production: the header CSP has no `default-src`,
      `script-src` or `style-src` (the per-page meta CSP carries them, with
      hashes), so rule 10055 will report differently. Read the report before
      touching `.zap/rules.tsv`; the triage policy in AGENTS.md applies.

## 4. Cutover (one PR, one release)

### What the cutover PR changed

1. Root `Dockerfile` builds `site/` (it was `site/Dockerfile`). `frontend/`,
   `agent/`, `backend/`, `evals/`, `nightly-evals.yml`, `reindex.yml` and the
   pgvector ingestion scripts are deleted.
2. `deploy.yml` builds the `site` and `guide` images as `deploy-beta.yml` does,
   deploys the Guide to a new service, `portfolio-guide`, and passes its URL to
   `portfolio-frontend` as `GUIDE_API_URL`. The site's service keeps its name
   because the domain mappings point at it. A smoke test runs before ZAP.
3. nginx: pages, the 404 page and `.txt`/`.xml` files send
   `no-cache, no-store, must-revalidate`; `/sitemap.xml` redirects to
   `/sitemap-index.xml` and `robots.txt` names the new one.
4. `scripts/resume/build_resume.mjs` writes to `site/public/resume/`. The
   changeset-name guard and the resume guards moved into `site/src/lib/`.
5. `ci.yml`: one job, still named `Quality checks` (the name the `protect-main`
   ruleset requires), now building and testing `site/` and `guide/`.
6. Terraform: the Cloud SQL resources and `cloudsql.*` roles, never applied,
   are removed; the public-invoker binding moves from `portfolio-agent` to
   `portfolio-guide`. Nothing was applied by the PR.

### Before merging the release PR

- [ ] The beta review in section 3 is done: draft badges removed, GAIA Scrum
      start date settled.
- [ ] Repository variables are what production should run with. Production
      reads the same ones as beta: `GUIDE_SERVICE_ACCOUNT`, `GUIDE_BACKEND`,
      `GUIDE_MODEL`, `GUESTBOOK_STORE`, `GUESTBOOK_PUBLISH`. One is production
      only: `GUIDE_MIN_INSTANCES` (unset means 0; `1` keeps an instance warm
      for about $10 a month).
- [ ] If `GUIDE_BACKEND` is `anthropic`: the workspace's monthly spend limit
      is one you accept for production traffic.

### After the release deploys

- [x] Read the Deploy run's smoke test and the ZAP baseline comment. Done
      Dec 19 2026 for v0.7.0; the result is the accepted-findings table in
      AGENTS.md.
- [ ] In Search Console, submit `https://seanbearden.com/sitemap-index.xml`
      (the old `/sitemap.xml` redirects to it).
- [ ] Once the site has been stable for a few days, delete the old chatbot
      stub service. Until then it is what a rollback redeploys to:

      ```bash
      gcloud run services delete portfolio-agent \
        --region=us-central1 --project=bearden-portfolio --account=YOU@EXAMPLE.COM
      ```

- [ ] The old `frontend` and `agent` images in Artifact Registry can go at the
      same time. The Heroku resume chatbot is
      separate: see `docs/retire-resume-chatbot.md`.

### Rollback

Fastest, and it needs no build: send traffic back to the last revision of the
old site. The old revision still has its image and its settings.

```bash
gcloud run revisions list --service=portfolio-frontend --limit=5 \
  --region=us-central1 --project=bearden-portfolio --account=YOU@EXAMPLE.COM
gcloud run services update-traffic portfolio-frontend --to-revisions=REVISION_NAME=100 \
  --region=us-central1 --project=bearden-portfolio --account=YOU@EXAMPLE.COM
```

That pins traffic to the named revision, so later deploys will not take over
until you run the same command with `--to-latest` in place of `--to-revisions`.

To rebuild the old site instead, run the old workflow on the old tree. Both
`--ref` and the `ref` field are needed: the first picks the workflow file, the
second what it checks out.

```bash
gh workflow run deploy.yml --ref v<previous> --field ref=v<previous>
```

Either way `portfolio-guide` is left running and unused; it scales to zero.

## What stays manual

- Domain mappings (out of Terraform, as before).
- The live eval run: it spends tokens, so it runs when someone asks for it.
- Guide spend ceiling: `GUIDE_DAILY_CAP` questions per instance per day times
  `--max-instances`. At beta's 500 x 2 and roughly 1,500 input tokens a
  question, the worst case is about 1.5 M input tokens a day.
