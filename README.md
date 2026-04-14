# Data Analysis Agent

An AI-powered analytics web application that lets users upload CSV or Excel datasets, automatically clean them, generate dashboards, produce AI insights, and discover additional chart directions from the detected schema.

## Stack

- Frontend: React, TypeScript, Tailwind CSS, Recharts, Axios
- Backend: Node.js, Express, TypeScript
- Analytics service: Python, FastAPI, Pandas, NumPy
- Data persistence: PostgreSQL + Prisma
- File artifacts: local persistent storage for uploaded files and cleaned Parquet outputs
- AI integration: Gemini API with deterministic fallback behavior when no API key is configured

## Features

- CSV and Excel upload
- Multi-sheet workbook handling
- Inline upload progress with drag-and-drop support
- Automatic data cleaning
- Schema detection and profiling
- Auto-generated KPI cards and charts
- AI insight generation
- Schema-aware chart ideas for each active sheet
- Dataset history for reopening prior uploads
- Dataset deletion from the upload page and dashboard
- Per-sheet deletion for workbook management
- Responsive dashboard UI with loading and error states

## Current Status

The current repository is an implemented v1 application, not just a scaffold.

- Upload page includes a single upload surface with inline progress and a recent-datasets grid.
- Dashboard includes a compact header, sheet selector, responsive sheet manager, KPI cards, chart grid, AI insights, cleaning actions, and data warnings.
- Chart Ideas includes schema-based chart recommendations, column group summaries, and a full detected-column reference for the selected sheet.
- Dataset and sheet delete actions remove both persisted records and related storage artifacts.

## Project Structure

```text
frontend/         React application
backend/          Express orchestration API, Prisma schema, and local artifact storage
python-service/   FastAPI analytics engine
samples/          Sample CSV and Excel files
docs/             Design and deployment documentation
shared/           Shared contract reference
```

## Sample Data

- `samples/ecommerce_orders.csv`
- `samples/retail_sales.xlsx`

The Excel sample includes:

- `Orders`
- `Customer Summary`
- `Empty Sheet`

That workbook is useful for validating multi-sheet handling, sheet switching, and empty-sheet behavior.

## Environment

Copy `.env.example` to `.env` and update values as needed.

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/data_analysis_agent?schema=public
BACKEND_PORT=4000
PYTHON_SERVICE_URL=http://127.0.0.1:8000
EPHEMERAL_STORAGE_MODE=false
FRONTEND_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
STORAGE_ROOT=
UPLOADS_ROOT=
DATASETS_ROOT=
PYTHON_SERVICE_ALLOW_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
```

Create `frontend/.env.local` only if you want to override the default same-origin `/api` base locally:

```env
VITE_API_BASE_URL=http://localhost:4000/api
```

For production builds, `VITE_API_BASE_URL` is optional if the frontend and backend are served from the same origin and `/api` is reverse-proxied to the backend. Use `frontend/.env.production.example` only when you need a different API origin.

If `GEMINI_API_KEY` is omitted, the app still works using fallback heuristics for insights and query planning.

## Install

From the repository root:

```bash
npm install
```

For Python dependencies:

```bash
cd python-service
pip install -r requirements.txt
```

## Database Setup

The backend requires PostgreSQL for dataset metadata, sheet state, and dashboard artifacts.

```bash
npm run db:deploy
```

This is the recommended migration-based path for shared environments, deployment, and CI/CD.
If you are iterating quickly on a throwaway local database, `npm run db:push:dev` is still available as a dev-only shortcut.

## Run In Development

Option 1: start everything from the root:

```bash
npm run dev
```

Option 2: run each service separately:

```bash
# terminal 1
python -m uvicorn app.main:app --reload --port 8000 --app-dir python-service

# terminal 2
npm run dev --workspace backend

# terminal 3
npm run dev --workspace frontend
```

App URLs:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:4000`
- Python service: `http://127.0.0.1:8000`

## Build

```bash
npm run build --workspace backend
npm run build --workspace frontend
```

## Test

Python tests:

```bash
cd python-service
python -m pytest -q
```

## API Summary

Backend:

- `GET /health`
- `POST /api/uploads`
- `GET /api/datasets`
- `DELETE /api/datasets/:id`
- `GET /api/datasets/:id`
- `GET /api/datasets/:id/dashboard`
- `POST /api/datasets/:id/analyze`
- `POST /api/datasets/:id/chat`
- `GET /api/datasets/:id/chat/history`
- `DELETE /api/datasets/:id/sheets/:sheetKey`

The backend still exposes chat endpoints, but the current v1 UI focuses on dashboard and chart-ideas workflows.

Python service:

- `GET /health`
- `POST /clean-data`
- `POST /analyze`
- `POST /generate-charts`
- `POST /generate-summary`
- `POST /query-data`

## Workbook Behavior

- A CSV is treated as a single logical sheet.
- An Excel workbook may contain one or more sheets.
- Valid sheets are processed independently.
- Empty sheets are marked as `empty` and excluded from dashboard generation.
- Dashboard and chart-idea guidance are scoped to the selected sheet.

## Storage Model

- PostgreSQL stores dataset metadata, sheet metadata, dashboard artifacts, and related analysis records.
- `backend/storage/uploads` stores original uploaded files.
- `backend/storage/datasets` stores cleaned Parquet artifacts and sheet working files.
- `STORAGE_ROOT`, `UPLOADS_ROOT`, and `DATASETS_ROOT` can be overridden for managed disks or mounted volumes.

This split keeps relational app data queryable while avoiding large binary files inside the database.

## Notes

- The Gemini integration is intentionally constrained. Model output is converted into a safe JSON query plan instead of raw code execution.
- Create Gemini API keys in Google AI Studio and keep them server-side only.
- The backend now requires `DATABASE_URL` at startup.
- The Python service now only reads and writes files inside the configured upload and dataset storage roots.
- Set `EPHEMERAL_STORAGE_MODE=true` only for demo deployments where local files may disappear between restarts, such as the free Render path.
- If you deploy multiple backend instances, move file artifacts to shared/object storage first.

## Documentation

- [AI Data Analysis Agent Design](docs/AI_DATA_ANALYSIS_AGENT_DESIGN.md)
- [Deployment Guide](docs/DEPLOYMENT_GUIDE.md)
- [Render Deployment Guide](docs/RENDER_DEPLOYMENT_GUIDE.md)
- [Project Submission Documentation](docs/PROJECT_SUBMISSION_DOCUMENTATION.md)
