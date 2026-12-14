FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Public origin baked into canonical links and the sitemap.
ARG DOCS_SITE_URL=https://docs.tantilium.cloud
ENV DOCS_SITE_URL=$DOCS_SITE_URL
RUN npm run build

# The official nginx image (stable line), run unprivileged the same way
# nginxinc/nginx-unprivileged does: no `user` directive, pid and temp files
# under /tmp, cache owned by uid 101. nginx-unprivileged itself stopped
# publishing in Oct 2026 and its 1.30.6 fails the CRITICAL scan.
# apk upgrade pulls in Alpine fixes released since the base was built.
FROM nginx:1.30-alpine AS runner
RUN apk upgrade --no-cache \
 && sed -i -e '/^user /d' -e 's,^pid .*,pid /tmp/nginx.pid;,' /etc/nginx/nginx.conf \
 && sed -i '/^http {/a\    client_body_temp_path /tmp/client_temp;\n    proxy_temp_path /tmp/proxy_temp;\n    fastcgi_temp_path /tmp/fastcgi_temp;\n    uwsgi_temp_path /tmp/uwsgi_temp;\n    scgi_temp_path /tmp/scgi_temp;' /etc/nginx/nginx.conf \
 && chown -R 101:101 /var/cache/nginx /etc/nginx/conf.d \
 && chmod -R g+w /var/cache/nginx /etc/nginx/conf.d
COPY --from=builder /app/build /usr/share/nginx/html
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
USER 101

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]