FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Public origin baked into canonical links and the sitemap.
ARG DOCS_SITE_URL=https://docs.tantilium.cloud
ENV DOCS_SITE_URL=$DOCS_SITE_URL
RUN npm run build

# Stable nginx line; apk upgrade pulls in Alpine security fixes released
# since the base image was built (the platform scan fails on CRITICALs).
FROM nginxinc/nginx-unprivileged:1.30-alpine AS runner
USER root
RUN apk upgrade --no-cache
USER 101

COPY --from=builder /app/build /usr/share/nginx/html
COPY nginx/default.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]