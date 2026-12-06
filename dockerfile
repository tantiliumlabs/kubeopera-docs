FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Public origin baked into canonical links and the sitemap.
ARG DOCS_SITE_URL=https://docs.tantilium.cloud
ENV DOCS_SITE_URL=$DOCS_SITE_URL
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runner

COPY --from=builder /app/build /usr/share/nginx/html
COPY nginx/default.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]