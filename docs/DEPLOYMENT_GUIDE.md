# Deployment Guide

## 1. Overview

This document explains how to deploy the current version of the Data Analysis Agent application.

For Render-specific deployment using the repository's Docker and Blueprint files, see `docs/RENDER_DEPLOYMENT_GUIDE.md`.

The application has three runtime pieces:

1. A static React frontend built with Vite.
2. A Node.js + Express backend API.
3. A Python + FastAPI analytics service.
4. A PostgreSQL database used by Prisma for dataset metadata and persisted analysis records.

## 2. Current Deployment Model

The current implementation is best deployed as a single-server application or as four tightly coordinated services behind one reverse proxy.

Important current constraint:

1. The app stores uploaded source files and cleaned Parquet artifacts on the local filesystem under `backend/storage`.
2. Metadata and dashboard-related records are stored in PostgreSQL.

That means:

1. A single-instance deployment is still the safest production choice right now.
2. If you run multiple backend instances, they must share the same persistent file storage for uploaded and cleaned artifacts.
3. PostgreSQL already centralizes dataset history and dashboard metadata across devices.
4. Dataset and sheet deletions already cascade across PostgreSQL records and local file artifacts.
5. For full horizontal scaling, move file artifacts to object/shared storage first.

## 3. Recommended Production Topology

Recommended topology for the current codebase:

1. Nginx as the public reverse proxy.
2. Frontend static assets served by Nginx.
3. Backend Express API running on `127.0.0.1:4000`.
4. Python FastAPI service running on `127.0.0.1:8000`.
5. PostgreSQL reachable from the backend through `DATABASE_URL`.
6. Persistent disk mounted for `backend/storage`.

Example public routing:

1. `https://app.example.com/` -> frontend static build
2. `https://app.example.com/api/` -> Express backend
3. Python service remains private and is called only by Express

### What Users Experience on Other Devices

In the current architecture:

1. The frontend is loaded from one public URL.
2. Recent datasets and dashboard artifacts come from the same PostgreSQL database.
3. Uploaded files and cleaned artifacts are read from the same server-side persistent storage.
4. As a result, users on other devices or browsers can reopen the same deployed application and see the same uploaded datasets and generated dashboards.

## 4. Prerequisites

Recommended server baseline:

1. Ubuntu 22.04 or 24.04
2. Node.js 22.x
3. Python 3.12 or 3.13
4. `pip`, `venv`, `git`
5. Nginx
6. PostgreSQL 15 or later, or a managed PostgreSQL provider
7. A system user for the app, for example `deploy`
8. A persistent disk path with read/write access for the app

## 5. Environment Variables

### Backend

Create a root `.env` file:

```env
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/data_analysis_agent?schema=public
BACKEND_PORT=4000
PYTHON_SERVICE_URL=http://127.0.0.1:8000
FRONTEND_ORIGIN=https://app.example.com
STORAGE_ROOT=/opt/data-analysis-agent/backend/storage
UPLOADS_ROOT=/opt/data-analysis-agent/backend/storage/uploads
DATASETS_ROOT=/opt/data-analysis-agent/backend/storage/datasets
PYTHON_SERVICE_ALLOW_ORIGINS=https://app.example.com
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
```

Notes:

1. `FRONTEND_ORIGIN` supports a comma-separated list if needed.
2. `DATABASE_URL` must be valid before the backend starts, because Prisma connects on startup.
3. Leave `GEMINI_API_KEY` empty if you want fallback non-Gemini behavior.

### Frontend

Create `frontend/.env.production` only if the frontend needs to call an API origin other than its own host:

```env
VITE_API_BASE_URL=https://app.example.com/api
```

If you serve the frontend and backend from the same public origin, the frontend now falls back to `/api` automatically.
Use `frontend/.env.production.example` as the template only when you need to override that default.

## 6. Production Directory Layout

One clean layout is:

```text
/opt/data-analysis-agent/
  backend/
  frontend/
  python-service/
  shared/
  samples/
  docs/
  package.json
  package-lock.json
  .env
```

## 7. Build and Install Steps

### 1. Clone the repository

```bash
git clone <your-repo-url> /opt/data-analysis-agent
cd /opt/data-analysis-agent
```

### 2. Install Node dependencies

```bash
npm ci
```

If `package-lock.json` is not present, use:

```bash
npm install
```

### 3. Create a Python virtual environment

```bash
cd /opt/data-analysis-agent/python-service
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
cd /opt/data-analysis-agent
```

### 4. Create environment files

Create:

1. `/opt/data-analysis-agent/.env`
2. `/opt/data-analysis-agent/frontend/.env.production`

### 5. Build backend and frontend

```bash
cd /opt/data-analysis-agent
npm run db:deploy
npm run build --workspace backend
npm run build --workspace frontend
```

For local prototyping you can still use `npm run db:push:dev`, but the repository now treats versioned migrations as the standard deploy path.

## 8. Runtime Commands

### Python service

```bash
cd /opt/data-analysis-agent
/opt/data-analysis-agent/python-service/.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --app-dir python-service
```

### Backend service

```bash
cd /opt/data-analysis-agent
node backend/dist/index.js
```

The frontend does not need a Node server in production if you serve `frontend/dist` with Nginx.
These raw commands are best used for manual validation only. In production, run the backend and Python service through the `systemd` units below so they automatically restart if the process exits unexpectedly.

## 9. Database Initialization

If PostgreSQL is running locally on the same host, create the application database first:

```bash
sudo -u postgres psql -c "CREATE DATABASE data_analysis_agent;"
```

Then verify Prisma can reach it:

```bash
cd /opt/data-analysis-agent
npm run db:deploy
```

## 10. Systemd Service Files

### Python service

Create `/etc/systemd/system/data-analysis-python.service`

```ini
[Unit]
Description=Data Analysis Agent Python Service
After=network.target
StartLimitIntervalSec=60
StartLimitBurst=5

[Service]
Type=simple
User=deploy
WorkingDirectory=/opt/data-analysis-agent
EnvironmentFile=/opt/data-analysis-agent/.env
ExecStart=/opt/data-analysis-agent/python-service/.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --app-dir python-service
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

### Backend service

Create `/etc/systemd/system/data-analysis-backend.service`

```ini
[Unit]
Description=Data Analysis Agent Backend API
After=network.target data-analysis-python.service
Requires=data-analysis-python.service
StartLimitIntervalSec=60
StartLimitBurst=5

[Service]
Type=simple
User=deploy
WorkingDirectory=/opt/data-analysis-agent
EnvironmentFile=/opt/data-analysis-agent/.env
ExecStart=/usr/bin/node /opt/data-analysis-agent/backend/dist/index.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

### Enable and start services

```bash
sudo systemctl daemon-reload
sudo systemctl enable data-analysis-python.service
sudo systemctl enable data-analysis-backend.service
sudo systemctl start data-analysis-python.service
sudo systemctl start data-analysis-backend.service
```

### Check service status

```bash
sudo systemctl status data-analysis-python.service
sudo systemctl status data-analysis-backend.service
```

These `systemd` units already provide PM2-like auto-healing for the backend and Python service through `Restart=always`.
If either process crashes or is killed unexpectedly, `systemd` will start it again after `RestartSec=5`.
The frontend is static and served by Nginx, so Nginx is the only long-running process on the frontend side.

## 11. Nginx Configuration

Create a site config such as `/etc/nginx/sites-available/data-analysis-agent`

```nginx
server {
    listen 80;
    server_name app.example.com;

    root /opt/data-analysis-agent/frontend/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:4000/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable the site:

```bash
sudo ln -s /etc/nginx/sites-available/data-analysis-agent /etc/nginx/sites-enabled/data-analysis-agent
sudo nginx -t
sudo systemctl reload nginx
```

After that, add HTTPS with Certbot or your preferred TLS setup.

## 12. Persistent Storage Requirements

The backend writes file artifacts into:

```text
backend/storage/
  uploads/
  datasets/
```

Make sure:

1. The service user can write to this directory.
2. The directory is backed by persistent disk.
3. Disk space is monitored, because uploads and cleaned artifacts will grow over time.
4. The Python service and backend both point at the same configured storage roots.

Application metadata is not stored here anymore. Dataset history and dashboard artifacts are stored in PostgreSQL.

Current behavior note:

1. Deleting a dataset from the UI removes its related PostgreSQL records and corresponding local storage artifacts.
2. Deleting a single sheet removes its sheet-specific artifacts and, if it was the last remaining sheet, removes the full dataset.
3. The Python service now rejects any read or write path outside the configured upload and dataset roots.

Recommended permissions:

```bash
sudo chown -R deploy:deploy /opt/data-analysis-agent
```

## 13. Health Checks

Use these endpoints in monitoring and load balancer checks:

1. Backend: `GET /health` on port `4000`
2. Python service: `GET /health` on port `8000`

Examples:

```bash
curl http://127.0.0.1:4000/health
curl http://127.0.0.1:8000/health
```

## 14. Deployment Checklist

Before going live, verify:

1. `.env` is present on the server.
2. `frontend/.env.production` is set correctly before the frontend build.
3. PostgreSQL is running and reachable through `DATABASE_URL`.
4. Prisma migrations have been applied.
5. `frontend/dist` exists after the build.
6. `backend/dist` exists after the build.
7. Python virtual environment is installed and working.
8. Nginx can read `frontend/dist`.
9. Backend can write to `backend/storage`.
10. Backend can reach `http://127.0.0.1:8000`.
11. Health checks return `200 OK`.
12. Uploading a sample Excel workbook works after deployment.

## 15. Post-Deployment Smoke Test

After deployment:

1. Open the web app.
2. Upload `samples/retail_sales.xlsx`.
3. Confirm the dashboard loads for `Orders`.
4. Switch to `Customer Summary`.
5. Confirm `Empty Sheet` is marked unavailable.
6. Open the `Chart Ideas` view for the dataset.
7. Confirm chart recommendations and column groups are shown for the active sheet.
8. Refresh the app or open it from another device and confirm the dataset still appears in the recent-datasets list.
9. Confirm the chart-ideas view still loads for the selected sheet after reload.
10. Delete one sheet from the Sheet Manager and confirm the remaining workbook sheets still work.
11. Delete a dataset from the upload page or dashboard and confirm it disappears from the recent-datasets list.

## 16. Updating the Application

A simple update flow:

```bash
cd /opt/data-analysis-agent
git pull
npm ci
cd python-service
source .venv/bin/activate
pip install -r requirements.txt
cd ..
npm run db:deploy
npm run build --workspace backend
npm run build --workspace frontend
sudo systemctl restart data-analysis-python.service
sudo systemctl restart data-analysis-backend.service
sudo systemctl reload nginx
```

## 17. Rollback Strategy

For safer updates:

1. Deploy from tagged releases.
2. Keep the last known-good build available.
3. If an update fails, roll back to the prior git tag or release artifact.
4. Restart backend and python services after rollback.

## 18. Troubleshooting

### Upload fails from browser

Check:

1. `FRONTEND_ORIGIN` matches the real frontend domain.
2. `VITE_API_BASE_URL` points to the correct public API URL.
3. Nginx forwards `/api/` correctly.
4. Backend and Python services are both healthy.

### Dashboard does not load

Check:

1. Backend logs
2. Python service logs
3. Write permissions for `backend/storage`
4. Whether Prisma can reach PostgreSQL
5. Whether the uploaded sheet was marked `empty` or `error`

### Chart ideas page looks empty

Check:

1. The selected sheet finished processing and is marked `ready`
2. The dashboard payload includes a schema profile for the active sheet
3. The sheet contains at least some numeric, categorical, or date fields
4. The frontend was rebuilt with the latest UI changes before deployment

### Backend fails on startup

Check:

1. `DATABASE_URL` exists in `.env`
2. PostgreSQL is reachable from the server
3. `npm run db:generate` has been executed after dependency install
4. The schema migration has been deployed
5. The service user has access to the correct environment file

## 19. Known Production Gaps

This deployment guide is for the current app as implemented. The following are not yet fully production-grade:

1. No object storage integration yet for uploaded and cleaned file artifacts
2. No background worker queue for large datasets
3. No auth layer yet
4. No structured observability stack yet
5. The included Render deployment is still a single-container v1 setup, not a horizontally scalable multi-service architecture

## 20. Recommended Next Hardening Steps

Before scaling usage, prioritize:

1. S3-compatible object storage for uploads and cleaned artifacts
2. Background jobs for workbook processing
3. Split the current single-container deployment into separate services after shared storage is introduced
4. Auth, rate limiting, and request tracing
5. Prisma migrations in CI/CD plus backup and restore procedures for PostgreSQL
