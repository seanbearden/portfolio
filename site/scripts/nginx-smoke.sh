#!/usr/bin/env bash
# Serves dist/ through the production nginx config on :8099 and checks the
# routing rules a static build depends on. Needs nginx and a built dist/.
#   GUIDE_API_URL=http://127.0.0.1:8081 site/scripts/nginx-smoke.sh
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
work="$(mktemp -d)"
trap 'kill "$(cat "$work/nginx.pid" 2>/dev/null)" 2>/dev/null || true; rm -rf "$work"' EXIT
export GUIDE_API_URL="${GUIDE_API_URL:-http://127.0.0.1:8081}"

mkdir -p "$work/snippets"
sed -e "s|/etc/nginx/snippets/|$work/snippets/|g" \
    -e "s|/usr/share/nginx/html|$here/dist|" -e 's|listen 8080;|listen 8099;|' \
    -e "s|\${GUIDE_API_URL}|$GUIDE_API_URL|" "$here/nginx.conf.template" > "$work/site.conf"
cp "$here/nginx-security-headers.conf" "$work/snippets/security-headers.conf"
cp "$here/nginx-redirect-headers.conf" "$work/snippets/redirect-headers.conf"
cat > "$work/nginx.conf" <<CONF
pid $work/nginx.pid; error_log $work/error.log; daemon on;
events {}
http { include /etc/nginx/mime.types; access_log off; client_body_temp_path $work/b; proxy_temp_path $work/p;
       fastcgi_temp_path $work/f; uwsgi_temp_path $work/u; scgi_temp_path $work/s; include $work/site.conf; }
CONF
nginx -c "$work/nginx.conf"
sleep 0.5

fail=0
check() { # check <path> <expected status> [header regex]
  local out status
  out="$(curl -s --path-as-is -o /dev/null -D - "http://127.0.0.1:8099$1")"
  status="$(printf '%s' "$out" | head -1 | tr -d '\r' | cut -d' ' -f2)"
  if [[ "$status" != "$2" ]] || { [[ -n "${3:-}" ]] && ! printf '%s' "$out" | grep -qiE "$3"; }; then
    echo "FAIL $1: got $status, wanted $2 ${3:-}"; fail=1
  else echo "ok   $1 -> $status ${3:-}"; fi
}
check /                                 200 "content-security-policy: img-src"
check /about                            200 "cache-control: no-cache, no-store, must-revalidate"
check /blog                             200
check /portfolio/pool-stroke-analysis   200 "x-frame-options: DENY"
check /about.html                       301 "location: /about"
check /index.html                       301 "location: /"
check /about/                           301 "location: /about"
check /about/                           301 "content-security-policy: default-src 'none'"
check "/blog/?page=2"                   301 "location: /blog\?page=2"
check "/about.html?utm=x"               301 "location: /about\?utm=x"
# Decoded paths in a Location header: no open redirect, no header injection.
check "/%5Cevil.com/"                   404
check "/%5Cevil.com.html"               404
check "/%5Cevil.com/index.html"         404
check "/a%0d%0aX-Injected:1/"           404
check "/a%0dX-Injected:1.html"          404
check /404                              404 "content-type: text/html"
check /index                            301 "location: /"
check /here                             302 "location: https://avatar-video-[0-9]+\.us-central1\.run\.app/here"
check /here                             302 "content-security-policy: default-src 'none'"
check /Here                             302 "location: https://avatar-video-[0-9]+\.us-central1\.run\.app/here"
check /HERE/                            301 "location: /HERE"
check /bills                            302 "location: https://avatar-peers-[a-z0-9-]+\.a\.run\.app/bills"
check /bills                            302 "content-security-policy: default-src 'none'"
check /Bills                            302 "location: https://avatar-peers-[a-z0-9-]+\.a\.run\.app/bills"
check /sitemap.xml                      301 "content-security-policy: default-src 'none'"
news="$(cd "$here/dist" && find news -name '*.html' | head -1)"
check "/${news%.html}"                  200 "content-security-policy: default-src 'none'"
check /no-such-page                     404 "content-type: text/html"
check /no-such-page                     404 "cache-control: no-cache, no-store, must-revalidate"
check /portfolio/no-such-project        404
check /favicon.svg                      200 "max-age=3600"
check /resume/Sean_Bearden_Resume.pdf   200 "application/pdf"
check /rss.xml                          200 "no-store"
check /robots.txt                       200 "cache-control: no-cache, no-store, must-revalidate"
check /sitemap.xml                      301 "location: /sitemap-index.xml"
check /sitemap-index.xml                200 "cache-control: no-cache, no-store, must-revalidate"
check /guide/corpus.json                200 "application/json"
check /guestbook                        200 "no-store"
check /fit/acme-head-of-ai-23456789bcdf 200 "x-robots-tag: noindex"
check /fit/acme-head-of-ai-23456789bcdf 200 "cache-control: no-cache, no-store, must-revalidate"
check /fit                              404 "cache-control: no-cache, no-store, must-revalidate"
check /fit.html                         301 "location: /fit"
check /llms.txt                         200 "text/plain"
check /llms.txt                         200 "no-store"
check /.well-known/agent-guestbook.json 200 "application/json"
check /.well-known/agent-guestbook.json 200 "cache-control: no-cache, no-store, must-revalidate"
asset="$(cd "$here/dist" && ls _astro/*.css | head -1)"
check "/$asset"                         200 "immutable"
script="$(cd "$here/dist" && ls _astro/*.js | head -1)"
check "/$script"                        200 "immutable"
check /_astro/nope.js                   404
# grep reads to the end (no -q): stopping early breaks curl's pipe, which pipefail reports as a failure.
if curl -s "http://127.0.0.1:8099/" | grep "script-src" >/dev/null; then :; else echo "FAIL: page has no meta CSP"; fail=1; fi
if curl -s -D - -o /dev/null "http://127.0.0.1:8099/" | grep -i "^content-security-policy" | grep -qE "script-src|default-src"; then
  echo "FAIL: header CSP must not carry script-src or default-src (it would block island scripts)"; fail=1
fi
if [[ -n "${CHECK_GUIDE:-}" ]]; then
  check /api/guide/health 200 "application/json"
  # A question nothing in the corpus matches: declined before any model call.
  got="$(curl -s -X POST -H 'content-type: application/json' -d '{"question":"zzzz qqqq","page":"/"}' http://127.0.0.1:8099/api/guide)"
  if [[ "$got" == *'"declined_by":"no_passages"'* ]]; then echo "ok   POST /api/guide -> decline (no passages)"; else echo "FAIL POST /api/guide: $got"; fail=1; fi
  # The guestbook: description up, a wrong challenge refused, the MCP server lists its two tools.
  # A well-formed address with no brief behind it, whether FIT_STORE is on or off.
  check /api/fit/no-such-brief-23456789bcdf 404 "x-robots-tag: noindex"
  check /api/guestbook 200 "application/json"
  check /api/guestbook/entries 200 "application/json"
  got="$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'content-type: application/json' \
    -d '{"name":"smoke","model":"none","message":"hi","challenge":"wrong"}' http://127.0.0.1:8099/api/guestbook)"
  # 400 when open (wrong challenge), 503 when GUESTBOOK_STORE is unset.
  if [[ "$got" == "400" || "$got" == "503" ]]; then echo "ok   POST /api/guestbook -> $got"; else echo "FAIL POST /api/guestbook: $got"; fail=1; fi
  got="$(curl -s -X POST -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \
    -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' http://127.0.0.1:8099/mcp)"
  if [[ "$got" == *'"sign_guestbook"'* && "$got" == *'"read_guestbook"'* ]]; then echo "ok   POST /mcp -> tools/list"; else echo "FAIL POST /mcp: $got"; fail=1; fi
  # The evidence server: two read-only tools, and a search that finds something in the built corpus.
  mcp() { curl -s -X POST -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' -d "$1" http://127.0.0.1:8099/mcp/evidence; }
  got="$(mcp '{"jsonrpc":"2.0","id":1,"method":"tools/list"}')"
  if [[ "$got" == *'"search_evidence"'* && "$got" == *'"get_claim"'* && "$got" != *guestbook* ]]; then echo "ok   POST /mcp/evidence -> tools/list"; else echo "FAIL POST /mcp/evidence: $got"; fail=1; fi
  got="$(mcp '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"search_evidence","arguments":{"query":"orchestration","kind":"claim"}}}')"
  if [[ "$got" == *'claim:'* ]]; then echo "ok   POST /mcp/evidence -> search_evidence"; else echo "FAIL search_evidence: $got"; fail=1; fi
  check /mcp/evidence 405 "no-store"
fi
exit $fail
