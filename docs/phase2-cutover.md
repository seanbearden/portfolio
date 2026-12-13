# Phase 2: beta, then cutover

The Astro site (`site/`) and the Guide service (`guide/`) are built and tested
on every PR but deploy nowhere by default. This page is the path from here to
production: a beta on its own Cloud Run services first, then one cutover
release. Every `gcloud` command needs `--account`; replace `YOU@EXAMPLE.COM`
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

Open one PR that does all of this, with a `minor` changeset:

1. Root `Dockerfile`: replace with `site/Dockerfile` (build context stays the
   repo root). Delete `frontend/nginx.conf.template` with `frontend/`.
2. `deploy.yml`: build `site` and `guide` images as `deploy-beta.yml` does
   (corpus extracted from the site image), deploy the Guide to
   `portfolio-agent` (or a new `portfolio-guide`, then delete the old service)
   with `--service-account` and `--max-instances`, and pass `GUIDE_API_URL` to
   `portfolio-frontend` instead of `CHATBOT_API_URL`.
3. Delete `frontend/`, `agent/` (the stub), `backend/` and `evals/` (the old
   chatbot and its OpenAI-judged evals), `nightly-evals.yml`, `reindex.yml`
   and `scripts/ingest_portfolio.py` (pgvector is not used).
4. `scripts/resume/build_resume.mjs`: write to `site/public/resume/`; drop
   `site/src/lib/resume.test.ts`. Move `frontend/src/utils/changesets.test.ts`
   into `site/` so the changeset-name guard survives.
5. `ci.yml`: drop the frontend job; the `site` job becomes the required check.
   Update branch protection to match.
6. `AGENTS.md`, `README.md`, the PR template and `site/README.md`: commands
   and paths now say `site/`.
7. Terraform: remove the Cloud SQL resources and the `cloudsql.*` roles that
   were never applied.

Then merge the release PR as usual. **Rollback** is a redeploy of the previous
tag: `gh workflow run deploy --field ref=v<previous>` rebuilds the old image
from the old tree, because the cutover is one commit.

## What stays manual

- Domain mappings (out of Terraform, as before).
- The live eval run: it spends tokens, so it runs when someone asks for it.
- Guide spend ceiling: `GUIDE_DAILY_CAP` questions per instance per day times
  `--max-instances`. At beta's 500 x 2 and roughly 1,500 input tokens a
  question, the worst case is about 1.5 M input tokens a day.
