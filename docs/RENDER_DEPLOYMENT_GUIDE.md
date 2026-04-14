# Render Deployment Guide

## 1. Overview

This guide explains the current Render setup in this repository.

It is now configured for the free Render demo path:

1. One free Docker web service
2. One free Render Postgres database
3. No persistent disk
4. Ephemeral local file storage under `/tmp`

This is a demo-oriented deployment, not a durable production setup.

## 2. What This Setup Includes

The Render deployment is built from:

1. `Dockerfile`
2. `.dockerignore`
3. `render.yaml`
4. `docker/render-entrypoint.sh`
5. `docker/supervisord.render.conf`
6. `docker/nginx.render.conf.template`
7. `scripts/run-prisma.cjs`

What each file does:

1. `Dockerfile` builds the frontend and backend in a builder stage, then copies the compiled output and Node modules into the runtime image.
2. `.dockerignore` keeps `.env`, `node_modules`, logs, build outputs, and storage artifacts out of the Docker build context.
3. `render.yaml` defines the free web service, free Postgres database, environment variables, and deploy trigger paths.
4. `docker/render-entrypoint.sh` creates ephemeral storage directories, renders the Nginx config, and runs `prisma migrate deploy`.
5. `docker/supervisord.render.conf` starts the Python service, backend, and Nginx in one container.
6. `docker/nginx.render.conf.template` serves the frontend and proxies `/api/*` and `/health`.
7. `scripts/run-prisma.cjs` finds Prisma whether npm hoists it to the repo root or keeps it under `backend/node_modules`.

## 3. Runtime Shape on Render

At runtime:

1. Nginx listens on Render's assigned `PORT`.
2. Nginx serves the built frontend from `/app/frontend/dist`.
3. Nginx proxies `/api/*` to the backend on `127.0.0.1:4000`.
4. Nginx proxies `/health` to the backend.
5. The backend calls the Python service on `http://127.0.0.1:8000`.
6. Uploaded files and cleaned datasets are stored under `/tmp/data-analysis-agent/storage`.
7. The backend runs in `EPHEMERAL_STORAGE_MODE=true`.

Internal ports:

1. Nginx: Render public `PORT`
2. Backend: `4000`
3. Python service: `8000`

Ephemeral storage paths:

1. `STORAGE_ROOT=/tmp/data-analysis-agent/storage`
2. `UPLOADS_ROOT=/tmp/data-analysis-agent/storage/uploads`
3. `DATASETS_ROOT=/tmp/data-analysis-agent/storage/datasets`

## 4. Public Route Map

The public URL layout is:

1. `/` and SPA routes for the frontend
2. `/api/*` for backend APIs
3. `/health` for health checks

Current backend mounts:

1. `/api/uploads`
2. `/api/datasets`
3. `/health`

The Python service is not publicly exposed.

## 5. Important Free-Tier Behavior

This setup is free-tier compatible because it no longer depends on a persistent disk.

But the tradeoffs are important:

1. Uploaded files are temporary.
2. Cleaned Parquet files are temporary.
3. Datasets can disappear after redeploys, cold starts, or container restarts.
4. The backend now auto-prunes stale dataset records when their local files no longer exist.
5. Free Render Postgres is still demo-grade and expires 30 days after creation.

This means:

1. The app is good for demos and evaluation.
2. It is not suitable for reliable long-term persistence.

## 6. Current Render Resources

The current `render.yaml` creates:

1. One web service named `data-analysis-agent`
2. One Postgres database named `data-analysis-agent-db`

Current defaults:

1. Web service plan: `free`
2. Web service region: `oregon`
3. Database plan: `free`
4. Database region: `oregon`

Build filter paths:

1. `.dockerignore`
2. `Dockerfile`
3. `docker/**`
4. `render.yaml`
5. `package.json`
6. `package-lock.json`
7. `backend/**`
8. `frontend/**`
9. `python-service/**`
10. `scripts/**`
11. `shared/**`

## 7. Environment Variables

### Variables defined by the Blueprint

| Variable | Source | Required | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | From the Render Postgres database | Yes | Prisma connection string |
| `GEMINI_API_KEY` | Set manually in Render | No, but recommended | Enables Gemini-powered features |
| `GEMINI_MODEL` | Blueprint default | No | Defaults to `gemini-2.5-flash` |
| `BACKEND_PORT` | Blueprint default | No | Internal backend port |
| `PYTHON_SERVICE_URL` | Blueprint default | No | Internal Python service URL |
| `EPHEMERAL_STORAGE_MODE` | Blueprint default | Yes for free demo mode | Enables stale-dataset pruning for temporary storage |
| `STORAGE_ROOT` | Blueprint default | No | Ephemeral storage root |
| `UPLOADS_ROOT` | Blueprint default | No | Upload path |
| `DATASETS_ROOT` | Blueprint default | No | Cleaned dataset path |

### Variables Render provides automatically

| Variable | Purpose |
| --- | --- |
| `PORT` | Public port for Nginx |
| `RENDER_EXTERNAL_HOSTNAME` | Render hostname |
| `RENDER_EXTERNAL_URL` | Full public Render URL |

### Optional variables

| Variable | When to set it | Why |
| --- | --- | --- |
| `FRONTEND_ORIGIN` | Only after adding a custom domain | Adds that domain to backend CORS |
| `PYTHON_SERVICE_ALLOW_ORIGINS` | Usually not needed | Python stays private behind backend |

### Example final Render values

```env
DATABASE_URL=<from Render Postgres>
GEMINI_API_KEY=<optional but recommended>
GEMINI_MODEL=gemini-2.5-flash
BACKEND_PORT=4000
PYTHON_SERVICE_URL=http://127.0.0.1:8000
EPHEMERAL_STORAGE_MODE=true
STORAGE_ROOT=/tmp/data-analysis-agent/storage
UPLOADS_ROOT=/tmp/data-analysis-agent/storage/uploads
DATASETS_ROOT=/tmp/data-analysis-agent/storage/datasets
FRONTEND_ORIGIN=
PYTHON_SERVICE_ALLOW_ORIGINS=
```

You do not need to upload a root `.env` file to Render.

## 8. Local Preflight Before Deployment

Recommended local checks:

```bash
npm install
cd python-service
pip install -r requirements.txt
python -m pytest -q
cd ..
npm run db:migrate:status
```

If you are pushing changes manually:

```bash
git add .
git commit -m "Configure free Render demo deployment"
git push origin <your-branch>
```

## 9. Detailed First-Time Render Steps

### Step 1. Push the repository

Make sure these are committed and pushed:

1. `Dockerfile`
2. `.dockerignore`
3. `render.yaml`
4. `docker/`
5. `scripts/run-prisma.cjs`
6. Backend, frontend, and Python code

### Step 2. Create the Blueprint

In Render:

1. Click `New +`
2. Choose `Blueprint`
3. Connect your Git provider if needed
4. Select this repository
5. Select the branch to deploy
6. Let Render detect `render.yaml`

There are no manual server commands to enter in Render for this setup.

### Step 3. Review the generated resources

Render should show:

1. One free web service named `data-analysis-agent`
2. One free Postgres database named `data-analysis-agent-db`

Verify:

1. Web plan is `free`
2. Database plan is `free`
3. Region is what you want

### Step 4. Fill required secret values

Set:

1. `GEMINI_API_KEY`

If you leave it empty:

1. The deploy still works
2. Gemini features fall back to heuristic behavior
3. `/health` shows `configured: false`

### Step 5. Create the services

Finish the Blueprint creation.

Render will then:

1. Provision the free Postgres database
2. Build the Docker image
3. Start the free web service

## 10. What Render Runs Automatically

### During build

Render builds from `Dockerfile` automatically.

Expected build flow:

1. Docker build starts from the repo root
2. `.dockerignore` reduces the Docker build context
3. `npm ci` installs workspace dependencies
4. `npm run db:generate` runs through `scripts/run-prisma.cjs`
5. `npm run build --workspace backend` builds the backend
6. `npm run build --workspace frontend` builds the frontend
7. Python dependencies install from `python-service/requirements.txt`

### During startup

The entrypoint runs automatically:

```bash
node /app/scripts/run-prisma.cjs migrate deploy --schema /app/backend/prisma/schema.prisma
```

Then `supervisord` starts:

1. FastAPI on `127.0.0.1:8000`
2. Backend on `127.0.0.1:4000`
3. Nginx on Render's public `PORT`

The backend also prunes stale datasets when `EPHEMERAL_STORAGE_MODE=true` and old files are missing.

## 11. Post-Deploy Verification

Open:

```text
https://<your-render-service>.onrender.com/health
```

Expected response shape:

```json
{
  "ok": true,
  "service": "backend",
  "storage": {
    "mode": "ephemeral"
  },
  "ai": {
    "provider": "gemini",
    "configured": true,
    "model": "gemini-2.5-flash"
  }
}
```

Then do a browser smoke test:

1. Open the app root URL
2. Confirm the upload page loads
3. Upload `samples/retail_sales.xlsx`
4. Confirm the dashboard opens
5. Open `Chart Ideas`
6. Refresh once and confirm the dataset still exists while the same instance is alive
7. Understand that after a restart or redeploy, the dataset may disappear and need re-upload

## 12. Custom Domain Setup

If you add a custom domain:

1. Add the custom domain in Render
2. Wait for it to become active
3. Open the `data-analysis-agent` service
4. Go to `Environment`
5. Add `FRONTEND_ORIGIN=https://your-domain.example`
6. Save
7. Redeploy

## 13. Updating the App

Normal update flow:

1. Push a commit to the connected branch
2. Render detects the change through `buildFilter`
3. Render rebuilds the image
4. The startup script runs `prisma migrate deploy`
5. The app starts again

You do not need:

1. `prisma db push` on Render
2. SSH access
3. Manual deploy commands on the server

## 14. Free-Tier Limitations

This free Render setup has real limitations:

1. Files are temporary because there is no persistent disk.
2. Old dataset history is not reliable across restarts.
3. The backend deletes stale dataset records automatically when temporary files disappear.
4. Free web services can cold start after inactivity.
5. Free Render Postgres expires 30 days after creation.

## 15. Troubleshooting

### Build fails

Check:

1. `Dockerfile` exists at the repo root
2. `.dockerignore` exists
3. `render.yaml` exists
4. `docker/` and `scripts/run-prisma.cjs` are committed
5. The correct branch is selected in Render

### Health check fails

Check Render logs for:

1. Prisma migration errors
2. Missing `DATABASE_URL`
3. Python dependency install errors
4. Backend startup errors
5. Nginx startup errors

### Dataset disappears later

That is expected in free demo mode after a restart, redeploy, or ephemeral storage reset.

The fix is:

1. Re-upload the dataset

### Gemini is not being used

Check:

1. `GEMINI_API_KEY` exists in Render
2. `/health` shows `"configured": true`

## 16. Summary

The current free Render deployment is intentionally a demo mode:

1. Free web service
2. Free Postgres
3. No disk
4. Ephemeral storage
5. Auto-pruning of stale dataset records

It is suitable for demos where persistence does not matter.
