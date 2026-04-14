FROM node:20-bookworm-slim AS build

ENV NPM_CONFIG_AUDIT=false
ENV NPM_CONFIG_FUND=false
ENV NPM_CONFIG_UPDATE_NOTIFIER=false
ENV DEBIAN_FRONTEND=noninteractive

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates \
    openssl \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY backend backend
COPY frontend frontend
COPY scripts scripts
COPY shared shared

RUN npm ci --no-audit --no-fund
RUN npm run db:generate
RUN npm run build --workspace backend
RUN npm run build --workspace frontend


FROM node:20-bookworm-slim AS runtime

ENV NODE_ENV=production
ENV PORT=10000
ENV BACKEND_PORT=4000
ENV PYTHON_SERVICE_URL=http://127.0.0.1:8000
ENV STORAGE_ROOT=/tmp/data-analysis-agent/storage
ENV PYTHONUNBUFFERED=1
ENV PIP_NO_CACHE_DIR=1
ENV NPM_CONFIG_AUDIT=false
ENV NPM_CONFIG_FUND=false
ENV NPM_CONFIG_UPDATE_NOTIFIER=false
ENV DEBIAN_FRONTEND=noninteractive
ENV PATH=/opt/venv/bin:$PATH

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates \
    gettext-base \
    nginx \
    openssl \
    python3 \
    python3-pip \
    python3-venv \
    supervisor \
  && rm -rf /var/lib/apt/lists/*

RUN python3 -m venv /opt/venv

COPY scripts scripts

COPY python-service/requirements.txt python-service/requirements.txt

RUN /opt/venv/bin/pip install --no-cache-dir -r python-service/requirements.txt

COPY --from=build /app/node_modules node_modules
COPY --from=build /app/backend/node_modules backend/node_modules
COPY --from=build /app/backend/prisma backend/prisma
COPY --from=build /app/backend/dist backend/dist
COPY --from=build /app/frontend/dist frontend/dist
COPY python-service/app python-service/app
COPY docker/nginx.render.conf.template /etc/nginx/templates/default.conf.template
COPY docker/render-entrypoint.sh /usr/local/bin/render-entrypoint.sh
COPY docker/supervisord.render.conf /etc/supervisor/render-supervisord.conf

RUN chmod +x /usr/local/bin/render-entrypoint.sh \
  && rm -f /etc/nginx/sites-enabled/default /etc/nginx/conf.d/default.conf \
  && mkdir -p /var/log/nginx /var/log/supervisor \
  && rm -f /var/log/nginx/access.log /var/log/nginx/error.log \
  && ln -sf /dev/stdout /var/log/nginx/access.log \
  && ln -sf /dev/stderr /var/log/nginx/error.log

EXPOSE 10000

CMD ["/usr/local/bin/render-entrypoint.sh"]
