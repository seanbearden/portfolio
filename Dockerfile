# The production image: the Astro site (site/) served by nginx. Build context
# is the repo root, because the build reads content/ and guide/evals:
#   docker build -t portfolio-site .
# Deploy and Deploy beta both build this file.
FROM node:26-slim AS build
WORKDIR /app
COPY content/ content/
COPY guide/evals/ guide/evals/
COPY site/package.json site/package-lock.json site/
RUN cd site && npm ci
COPY site/ site/
ARG PUBLIC_ASSETS_BASE_URL
RUN cd site && npm run build

FROM nginx:1.31-alpine AS production
COPY --from=build /app/site/dist /usr/share/nginx/html
COPY site/nginx-security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY site/nginx-redirect-headers.conf /etc/nginx/snippets/redirect-headers.conf
COPY site/nginx.conf.template /etc/nginx/templates/default.conf.template
# Only GUIDE_API_URL is substituted; nginx's own $variables are left alone.
ENV NGINX_ENVSUBST_FILTER=GUIDE_API_URL
EXPOSE 8080
