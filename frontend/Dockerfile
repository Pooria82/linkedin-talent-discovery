FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-fund --no-audit
COPY . .
ARG PUBLIC_ORIGIN=http://127.0.0.1:14301
RUN npm run build

FROM nginx:stable-alpine@sha256:83cc137be6094da4a311e2882a048eb15d463ff06250f4c05dd611d27468bdce
ENV API_UPSTREAM=backend:8000 NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 MAX_BODY=1k READ_ONLY=1
RUN apk add --no-cache --upgrade busybox=1.37.0-r35 busybox-binsh=1.37.0-r35 ssl_client=1.37.0-r35 zlib=1.4-r0
RUN rm -rf /usr/share/nginx/html/* /etc/nginx/conf.d/default.conf && \
    sed -i -e '/^user /d' -e 's/worker_processes  auto;/worker_processes  2;/' -e 's|^pid .*;|pid /tmp/nginx.pid;|' /etc/nginx/nginx.conf && \
    chown nginx:nginx /etc/nginx/conf.d /var/cache/nginx
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/templates/default.conf.template
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=4s --start-period=5s --retries=3 \
    CMD wget -q --spider http://127.0.0.1:8080/healthz || exit 1
