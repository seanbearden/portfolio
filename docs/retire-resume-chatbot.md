# Retiring the Heroku resume chatbot (issue #160)

The Guide replaced `bearden-resume-chatbot.com`. The site no longer links to it.
What is left happens in Cloudflare, Heroku, AWS and the key consoles, by hand,
in this order: the redirect goes first, so no visitor meets a dead page.

Heroku's CLI is not on the PATH on Sean's Mac, hence the full path below.

## 1. Redirect the domain (Cloudflare)

After the release that makes `#guide` open the Guide is live, check that
<https://seanbearden.com/#guide> opens the panel. Then, in the Cloudflare
dashboard, open the zone `bearden-resume-chatbot.com`:

1. **DNS > Records**: the records for `bearden-resume-chatbot.com` and `www`
   must be **Proxied** (orange cloud). A redirect rule only runs on proxied names.
2. **Rules > Create rule > Redirect Rule**, with:
   - Rule name: `Resume chatbot to the Guide`
   - If incoming requests match: **Wildcard pattern**
   - Request URL: `http*://*bearden-resume-chatbot.com/*`
   - Then, type: **Static**, URL: `https://seanbearden.com/#guide`
   - Status code: **301**, and leave "Preserve query string" off
3. Deploy the rule.

`www.bearden-resume-bot.com` also pointed at the app. If that domain is still
registered, repeat this in its zone with `http*://*bearden-resume-bot.com/*`.

Check, from a terminal; each should print a 301 and the new address:

```bash
curl -sI https://bearden-resume-chatbot.com | grep -iE '^(HTTP|location)'
curl -sI https://www.bearden-resume-chatbot.com | grep -iE '^(HTTP|location)'
```

No DNS TTL needs lowering: the names stay on Cloudflare and only the rule changes.

## 2. Turn the app off (Heroku), same day

```bash
~/.local/share/heroku/client/bin/heroku ps:scale web=0 --app bearden-resume-chatbot
~/.local/share/heroku/client/bin/heroku ps --app bearden-resume-chatbot
```

To undo, delete the Cloudflare rule and scale back to `web=1`.

## 3. Revoke the keys

- **OpenAI** and **AWS**: unused since December 2026. Delete the OpenAI key at
  <https://platform.openai.com/api-keys> and the access key of the IAM user the
  app used at <https://console.aws.amazon.com/iam/home#/users>.
- **Anthropic**: first make sure the Guide does not use the same key. These print
  the last four characters of each:

  ```bash
  ~/.local/share/heroku/client/bin/heroku config:get ANTHROPIC_API_KEY --app bearden-resume-chatbot | tail -c 5
  gcloud secrets versions access latest --secret=guide-anthropic-api-key \
    --project=bearden-portfolio --account="$(gcloud config get-value account)" | tail -c 5
  ```

  If they differ, delete the chatbot's key at
  <https://console.anthropic.com/settings/keys>. If they match, keep it.

## 4. Delete the app, about 30 days later

This cannot be undone. In Cloudflare, first replace each DNS record that points
at Heroku (a `herokudns.com` target) with a proxied `A` record to `192.0.2.1`, a
reserved address that serves nothing. The redirect keeps working, and nobody can
claim the old Heroku target. Then:

```bash
~/.local/share/heroku/client/bin/heroku apps:destroy --app bearden-resume-chatbot --confirm bearden-resume-chatbot
```

Check <https://dashboard.heroku.com/account/billing> for a dyno plan that
continues without the app.

## 5. Delete the AWS leftovers

The first version deployed a DynamoDB table of conversations and a daily email
report (`template.yaml` in the chatbot's repository). Find its stack, and save
the conversations if they are worth keeping:

```bash
aws cloudformation describe-stack-resources --region us-east-1 \
  --physical-resource-id SessionTable --query 'StackResources[0].StackName' --output text
aws dynamodb scan --region us-east-1 --table-name SessionTable > ~/Downloads/resume-chatbot-sessions.json
```

If the first command printed a stack name, this deletes that stack, table included:

```bash
aws cloudformation delete-stack --region us-east-1 --stack-name "$(aws cloudformation describe-stack-resources \
  --region us-east-1 --physical-resource-id SessionTable --query 'StackResources[0].StackName' --output text)"
```

If it reported that the stack does not exist, there is nothing to delete.

Last, archive `seanbearden/resume-chatbot` in its GitHub settings.
