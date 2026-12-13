# The Astro site (site/). Build context is the repo root, because the build
# reads content/ and guide/evals:
#   docker build -f site/Dockerfile -t portfolio-site .
# Used by the beta deploy; becomes the production image at cutover.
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
COPY site/nginx.conf.template /etc/nginx/templates/default.conf.template
# Only GUIDE_API_URL is substituted; nginx's own $variables are left alone.
ENV NGINX_ENVSUBST_FILTER=GUIDE_API_URL
EXPOSE 8080
