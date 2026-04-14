# AI-Powered Data Analysis Agent

## 1. Executive Summary

This document defines the product, system architecture, and implementation approach for a production-ready AI-powered data analysis web application. The platform enables users to upload CSV and Excel datasets, automatically clean and analyze them, generate dashboards and AI-written insights, and ask natural-language questions against the data.

The system is designed around three layers:

1. A React + TypeScript frontend for upload, dashboarding, schema exploration, and API-backed conversational analytics.
2. A Node.js + Express orchestration API for request handling, session management, job coordination, and gateway responsibilities.
3. A Python + FastAPI analytics service for data cleaning, profiling, chart generation, summary generation, and safe query execution over Pandas DataFrames.

Gemini is used in two places when configured and reachable:

1. Insight generation from structured statistical summaries.
2. Natural-language question translation into a safe structured query plan.

The architecture prioritizes clean UX, modular services, safe AI execution, and scalability for larger datasets.

### Current Implementation Status

The current repository now includes a working v1 implementation of this design with:

1. A React frontend for upload, dashboard, and chart-ideas workflows, with a legacy chat route that redirects to chart ideas.
2. An Express API for upload orchestration, dataset metadata, dashboard delivery, and chat/query endpoints.
3. A FastAPI analytics service for cleaning, profiling, chart generation, summary generation, and query execution.
4. PostgreSQL + Prisma persistence for dataset metadata, sheet metadata, dashboard artifacts, chat sessions, and chat history.
5. Local file storage for uploaded source files and cleaned Parquet artifacts.
6. Optional Gemini integration with deterministic fallback behavior when no API key is configured or Gemini requests fail.
7. Recent-dataset reopening, per-sheet deletion, and full dataset deletion workflows.
8. A refined UI with inline upload progress, a compact dashboard header, a responsive sheet manager, and a schema-driven chart-ideas workspace.

The main production-oriented features are implemented, while object storage, async job queues, auth, and deployment automation remain future enhancements.

## 2. Product Goals

### Goals

1. Let non-technical users upload raw datasets and get immediate analysis value.
2. Automatically clean and normalize data before analytics.
3. Generate KPI cards, charts, and narrative insights with minimal user effort.
4. Support natural-language exploration through a chat experience.
5. Provide a professional, modern, responsive UI that feels like a real analytics product.
6. Keep the backend modular enough to scale analytics and AI workloads independently.

### Non-Goals for Initial Version

1. Multi-user collaboration inside the same dataset workspace.
2. Real-time streaming datasets.
3. Arbitrary code execution on user data.
4. Fully custom BI report-building with drag-and-drop widgets.

## 3. Core User Journeys

### Upload Journey

1. User lands on the Upload page.
2. User drags a CSV or Excel file into the dropzone.
3. Frontend uploads the file to the Express API.
4. Express stores file metadata and forwards processing requests to FastAPI.
5. FastAPI parses sheets, profiles schema, cleans the dataset, and returns dataset metadata.
6. If the workbook has one valid sheet, the system auto-selects it and proceeds directly to analysis.
7. If the workbook has multiple valid sheets, the system stores metadata for each sheet and opens the dashboard with a default active sheet plus a visible sheet selector.
8. User is redirected to the Dashboard page when processing completes.
9. Previously uploaded datasets remain visible on the Upload page and can be reopened or deleted later.

### Dashboard Journey

1. User sees summary cards, charts, and AI-generated insights.
2. User can switch sheet context for Excel workbooks.
3. User can review data quality actions taken by the cleaning engine.
4. User can delete individual workbook sheets or remove the full dataset if needed.
5. User can refresh or re-run analysis if needed.

### Chart Ideas Journey

1. User opens the Chart Ideas page from the sidebar or via the legacy `/chat/:datasetId` route.
2. Frontend fetches the current dashboard payload for the active sheet from Express.
3. The UI derives chart recommendations from the returned schema profile.
4. User reviews suggested chart combinations, column groups, and full detected-column details.
5. User can switch sheet context and refresh recommendations without leaving the workspace.

### Chat Journey

1. A client sends a natural-language question such as "Top 5 customers by sales".
2. Express sends schema, sample rows, and conversation context to Gemini.
3. Gemini returns a structured query plan in JSON.
4. FastAPI validates and executes the plan against the cleaned dataset.
5. The response is returned as text, table, chart, or a mixed answer and is persisted by dataset and sheet.
6. The backend chat endpoints are implemented even though the current v1 UI emphasizes dashboard and chart-ideas workflows.

## 4. Functional Requirements

### Ingestion

1. Upload CSV and Excel files.
2. Support multi-sheet Excel workbooks.
3. Detect delimiter, encoding, and sheet names where applicable.
4. Treat each Excel sheet as its own analysis context with separate profiling, cleaning, dashboard artifacts, and chat scope.

### Data Cleaning

1. Normalize column names.
2. Remove duplicates.
3. Detect and fix data types.
4. Handle missing values using mean, median, mode, or configurable defaults by inferred column type.
5. Capture all cleaning actions in a machine-readable audit log.

### Analysis

1. Generate descriptive statistics for numeric and categorical columns.
2. Detect top categories, outliers, trends, and data quality warnings.
3. Produce chart-ready JSON configurations.
4. Build dashboard KPIs automatically.

### Insights

1. Convert structured analysis summaries into human-readable AI insights.
2. Highlight notable trends, anomalies, concentration, and distribution patterns.
3. Keep insight generation grounded in computed statistics rather than raw free-form prompting.

### Chat With Data

1. Accept natural-language questions.
2. Translate questions into a safe structured query format.
3. Execute queries against the cleaned data.
4. Return answer types as text, table, or chart.
5. Maintain session chat history.

### User Experience

1. Responsive layout.
2. Sidebar navigation.
3. Drag-and-drop upload.
4. Loading skeletons and progress states.
5. Clear error states and retry flows.
6. Smooth but subtle transitions.

## 5. High-Level Architecture

```text
+------------------+        +-----------------------+        +----------------------+
| React Frontend   | <----> | Node.js Express API   | <----> | Python FastAPI       |
| Upload/Dashboard |        | Orchestration Layer   |        | Analytics Engine     |
| Chart Ideas UI   |        | Session + Gemini Hub  |        | Pandas + NumPy       |
+------------------+        +-----------------------+        +----------------------+
          |                            |                               |
          |                            |                               |
          v                            v                               v
  Zustand Client Store          PostgreSQL                    Parquet artifacts on disk
                                dataset/chat/dashboard       backend/storage/uploads
                                metadata via Prisma          backend/storage/datasets
                                                     Optional Gemini API for insights + query planning
```

## 6. Repository Structure

```text
root/
  frontend/
    src/
      api/
      components/
      layouts/
      pages/
      store/
      types/
      utils/
      App.tsx
      main.tsx
      index.css
    package.json
  backend/
    prisma/
      schema.prisma
    src/
      db/
      routes/
      controllers/
      services/
      ai-agent/
      middleware/
      config/
      app.ts
      index.ts
      types.ts
    package.json
    storage/
  python-service/
    app/
      api/
      services/
      models/
      utils/
      main.py
    requirements.txt
    tests/
  shared/
    contracts/
  samples/
    ecommerce_orders.csv
    retail_sales.xlsx
  docs/
    AI_DATA_ANALYSIS_AGENT_DESIGN.md
  README.md
```

## 7. Frontend Design

### Frontend Stack

1. React + TypeScript
2. Tailwind CSS
3. Recharts
4. Axios

### Recommended Supporting Libraries

1. React Router for page routing.
2. Zustand for lightweight client state.
3. Lucide React for icons.
4. clsx and tailwind-merge for class composition.

The implemented frontend currently uses React Router, Zustand, Lucide React, Recharts, Axios, Tailwind CSS, and Vite.

### Page Structure

#### Upload Page

Purpose:
Single entry point for dataset ingestion.

Key UI Elements:

1. Drag-and-drop upload zone.
2. File type helper text.
3. Inline upload progress bar below the primary file action.
4. Lightweight file name and status messaging inside the main upload panel.
5. Recent datasets grid with reopen and delete actions.

Behavior:

1. Validate supported file extensions before upload.
2. Show in-card progress messaging while parsing, cleaning, and preparing the dashboard.
3. If a workbook has one valid sheet, route directly to dashboard with that sheet active.
4. If a workbook has multiple valid sheets, route to dashboard with the default sheet active and keep all detected sheets available in the selector.
5. Allow users to reopen previous uploads from PostgreSQL-backed dataset history.
6. Allow full dataset deletion from the upload page, including stored metadata, chat history, and local file artifacts.

#### Dashboard Page

Purpose:
Primary analytics workspace.

Layout:

1. Compact header with an `Automated Dashboard` label, dataset name, sheet selector, refresh action, delete action, and chart-ideas shortcut.
2. Responsive sheet manager with sheet status pills and per-sheet delete controls.
3. KPI cards row.
4. Two-column chart grid on desktop and single-column on mobile.
5. Insights panel below chart grid.
6. Cleaning actions and data warnings panels.

Behavior:

1. Fetch dashboard payload from Express.
2. Render charts based on backend-provided JSON config.
3. Support empty states when a dataset lacks chartable columns.
4. When the active sheet changes, refetch sheet-specific KPIs, charts, insights, and schema context.
5. Allow users to delete individual sheets without leaving the dashboard.
6. If the last remaining sheet is deleted, remove the dataset and route back to the upload page.

#### Chart Ideas Page

Purpose:
Schema-driven exploration of additional visuals for the active dataset.

Key UI Elements:

1. Header with dataset name, active-sheet selector, refresh action, and dashboard back link.
2. Summary cards for active sheet, sheet size, and recommendation count.
3. Recommended chart-idea cards derived from the schema profile.
4. Column-group panels for numeric, categorical, date, and boolean fields.
5. Scrollable all-columns reference with inferred types and sample values.

Behavior:

1. Fetch dashboard payload from Express and reuse its schema profile.
2. Recompute chart ideas client-side when the active sheet changes.
3. Refresh ideas without leaving the workspace.
4. Preserve a legacy `/chat/:datasetId` route by redirecting it to `/chart-ideas/:datasetId` while backend chat APIs remain available.

### UI Design Direction

Design principles:

1. Clean and minimal.
2. Soft neutral background with one controlled accent color.
3. Large spacing rhythm and readable typography.
4. Rounded cards, subtle borders, and low-elevation shadows.
5. Motion limited to fades, panel transitions, and progress feedback.

Suggested design tokens:

1. Background: off-white or cool gray.
2. Card surface: white with thin neutral border.
3. Accent: blue with mint support and coral used selectively for contrast.
4. Success and warning tokens for data quality messaging.

## 8. Backend Design

### Responsibilities of Express API

1. Accept file uploads from the frontend.
2. Manage dataset/session identifiers.
3. Coordinate calls to FastAPI.
4. Coordinate calls to Gemini for insight generation and safe query planning.
5. Persist chat history and dashboard metadata.
6. Expose a frontend-friendly API surface.
7. Enforce request validation, auth hooks, and rate limits later.
8. Track workbook-level metadata and sheet-level analysis status separately.

### Current Persistence Model

The current implementation now uses a split persistence model:

1. PostgreSQL stores dataset records, uploaded-file metadata, sheet metadata, dashboard artifacts, chat sessions, and chat messages.
2. Prisma provides the backend data-access layer and schema management.
3. Uploaded source files are stored under `backend/storage/uploads`.
4. Cleaned sheet artifacts are written as Parquet files under `backend/storage/datasets`.

This design makes dataset history and chat history available across devices in a deployed environment while keeping large binary files out of the relational database.

### Responsibilities of FastAPI Service

1. Parse CSV and Excel files.
2. Clean data and profile schema.
3. Compute statistics and KPIs.
4. Generate chart metadata.
5. Execute safe structured query plans against Pandas.
6. Return analysis artifacts in normalized JSON responses.
7. Produce independent cleaned artifacts for each Excel sheet when a workbook contains multiple sheets.

### Excel Workbook Handling Rules

1. A CSV file is treated as a single logical dataset with one default sheet context.
2. An Excel workbook may contain one or more sheets.
3. Empty sheets are skipped from dashboard generation but still listed in metadata with a status such as `empty` or `unsupported`.
4. Valid sheets are processed independently because schemas may differ from sheet to sheet.
5. The default active sheet should be the first valid non-empty sheet unless the user explicitly selects another one.
6. Dashboard payloads, chat responses, and cached artifacts must always be keyed by both `dataset_id` and `sheet_name`.
7. Chat queries must run only against the active sheet unless the product later adds cross-sheet analysis.

### Recommended Production Additions

1. Redis for job state and caching.
2. BullMQ or a similar queue in the Node layer for long-running tasks.
3. Object storage abstraction for uploaded files and cleaned exports.
4. Keep Prisma schema changes on the migration-based rollout path and avoid `db push` outside throwaway local development.

These are recommended next-step upgrades beyond the current PostgreSQL-backed v1 implementation.

## 9. AI Agent Pipeline

The AI system should not work as a single opaque prompt. It should follow a deterministic pipeline with clear contracts between stages.

### Stage 1: Data Understanding

Inputs:

1. Column names.
2. Inferred types.
3. Missing-value counts.
4. Sample rows.
5. Sheet metadata.

Outputs:

1. Schema profile.
2. Data quality summary.
3. Candidate analysis opportunities.

### Stage 2: Planning

The planner decides:

1. Which KPIs should be highlighted.
2. Which chart types fit the detected schema.
3. Which summary metrics are relevant for insight generation.
4. What additional aggregations are needed for trend or category analysis.

This stage is rule-based first and AI-assisted only when needed.

In the current implementation, this stage is primarily heuristic and schema-driven, with Gemini used only when configured and when outbound access succeeds.

### Stage 3: Execution

FastAPI performs:

1. Cleaning.
2. Descriptive statistics.
3. Trend and category aggregations.
4. Outlier detection.
5. Chart dataset generation.

### Stage 4: Insight Generation

Gemini receives a compact structured summary such as:

1. KPI values.
2. Trend deltas.
3. Top categories.
4. Outlier counts.
5. Data quality notes.

The model returns structured JSON with:

1. Executive summary.
2. Typed insights such as summary, trend, anomaly, or quality observations.
3. Suggested follow-up questions that are stored with dashboard artifacts for later analysis flows and API consumers.

### Stage 5: Query Handling

For chat questions:

1. Express sends schema, allowed operations, and user question to Gemini.
2. Gemini returns a structured query plan in JSON.
3. FastAPI validates the plan against an allowlist.
4. FastAPI executes the plan and formats the result.
5. Express packages the answer for frontend display.

## 10. Safe Query Execution Strategy

For production safety, the system should never execute raw model-generated Python code.

### Query Plan DSL

Use a JSON-based query plan such as:

```json
{
  "intent": "aggregation",
  "dataset_id": "ds_123",
  "sheet": "Orders",
  "filters": [
    { "column": "region", "operator": "equals", "value": "West" }
  ],
  "group_by": ["customer_name"],
  "metrics": [
    { "column": "sales", "operation": "sum", "alias": "total_sales" }
  ],
  "sort": [{ "column": "total_sales", "direction": "desc" }],
  "limit": 5,
  "response_type": "table"
}
```

### Supported Operations

1. Filter
2. Group by
3. Aggregate
4. Sort
5. Limit
6. Time bucketing
7. Top-N queries
8. Comparisons between categories or periods

### Validation Rules

1. Only known columns may be referenced.
2. Only approved operators and aggregation functions may be used.
3. Limits are capped.
4. Time groupings require date columns.
5. If validation fails, the model is asked for a corrected plan or the user gets a clarifying response.

The current implementation enforces the allowlist directly in FastAPI and caps result size to protect the UI and API.

## 11. Data Cleaning Engine Design

### Cleaning Steps

1. Standardize column names to snake_case.
2. Trim whitespace from headers and string values.
3. Remove duplicate rows.
4. Infer data types using Pandas with fallback rules.
5. Handle missing values:
   1. Numeric columns: mean or median based on skew detection.
   2. Categorical columns: mode or explicit "Unknown".
   3. Date columns: keep nulls unless a business rule says otherwise.
6. Convert date-like strings to datetimes.
7. Log each cleaning action in a structured report.

### Output

1. Cleaned dataframe.
2. Data quality report.
3. Column metadata.
4. Row/column counts before and after cleaning.

## 12. Analysis and Visualization Engine

### Schema-Driven Chart Rules

1. Numeric only: histogram and box-plot-ready statistics.
2. Categorical only: top categories bar chart.
3. Date + numeric: line chart by time bucket.
4. Numeric + numeric: scatter plot and correlation summary.

### Chart Selection Strategy

The long-term design can generate more candidates than needed and rank them by:

1. Data completeness.
2. Business usefulness.
3. Variance or information value.
4. Visual diversity across the dashboard.

The current implementation uses deterministic heuristics and returns a curated chart set that prioritizes meaningful coverage over a fixed count, with a practical target of at least four charts when the sheet supports it.

### Chart JSON Contract

```json
{
  "id": "chart_sales_trend",
  "title": "Monthly Sales Trend",
  "type": "line",
  "xKey": "month",
  "yKeys": ["sales"],
  "series": [
    { "month": "2025-01", "sales": 12000 },
    { "month": "2025-02", "sales": 13250 }
  ],
  "meta": {
    "description": "Sales aggregated by month",
    "source_sheet": "Orders"
  }
}
```

## 13. Dashboard Generator

### KPI Strategy

Choose KPI cards from the most relevant numeric fields and dataset-level counts:

1. Total rows
2. Primary metric sum
3. Average of primary metric
4. Min or max of primary metric

If semantic hints exist in column names such as `sales`, `revenue`, `amount`, `price`, or `profit`, prioritize those fields.

### Insights Panel

The insights panel should contain:

1. One short executive summary.
2. Three to five supporting insights.
3. One warning or anomaly note when relevant.
4. No inline prompt input on the dashboard itself; suggested questions are still generated and included in the dashboard payload for follow-up analysis and future chat UI surfaces.

## 14. API Design

### Express API Endpoints

#### `GET /health`

Backend health endpoint used for local smoke testing and deployment monitoring.

Current implementation example:

```json
{
  "ok": true,
  "service": "backend",
  "ai": {
    "provider": "gemini",
    "configured": true,
    "model": "gemini-2.5-flash"
  }
}
```

#### `POST /api/uploads`

Uploads dataset and creates a dataset record.

Response:

```json
{
  "datasetId": "ds_123",
  "status": "ready"
}
```

For the current local implementation, upload and initial analysis are synchronous for typical sample-sized files, so the dataset is usually returned in a ready state.

#### `GET /api/datasets/:id`

Returns dataset metadata, available sheets, and processing status.

#### `GET /api/datasets`

Returns recent dataset records so users can reopen prior uploads.

#### `DELETE /api/datasets/:id`

Deletes the dataset record, related sheets, dashboard artifacts, chat history, uploaded file metadata, and local storage artifacts.

#### `POST /api/datasets/:id/analyze`

Triggers or refreshes analysis pipeline.

#### `GET /api/datasets/:id/dashboard`

Returns:

1. Dataset summary
2. KPI cards
3. Charts
4. Insights
5. Suggested questions for follow-up analysis
6. Cleaning report
7. Active sheet metadata

#### `POST /api/datasets/:id/chat`

Accepts:

```json
{
  "message": "Top 5 customers by sales",
  "sheet": "Orders"
}
```

#### `GET /api/datasets/:id/chat/history`

Returns persisted chat history for the requested dataset and sheet context.

Returns:

```json
{
  "history": [
    {
      "role": "user",
      "content": "Top 5 customers by sales",
      "createdAt": "2026-04-12T10:00:00.000Z"
    },
    {
      "role": "assistant",
      "content": "Acme Corp leads the dataset by sales.",
      "createdAt": "2026-04-12T10:00:01.000Z",
      "answerType": "mixed"
    }
  ]
}
```

#### `DELETE /api/datasets/:id/sheets/:sheetKey`

Deletes a single workbook sheet and its dependent artifacts. If the deleted sheet is the last remaining sheet, the whole dataset is removed.

Returns:

```json
{
  "datasetDeleted": false,
  "deletedSheet": {
    "key": "orders",
    "name": "Orders"
  }
}
```

### FastAPI Endpoints

#### `GET /health`

Analytics-service health endpoint used for local smoke testing and deployment monitoring.

#### `POST /clean-data`

Input:

1. Dataset file path or object reference.
2. Selected sheet if applicable.

Output:

1. Cleaned data artifact reference.
2. Cleaning report.
3. Schema profile.
4. Workbook sheet metadata with per-sheet status when the uploaded file is Excel.

#### `POST /analyze`

Output:

1. Summary statistics.
2. KPI candidates.
3. Trend data.
4. Category rankings.
5. Outlier summaries.

#### `POST /generate-charts`

Output:

1. Ranked chart configurations.

#### `POST /generate-summary`

Output:

1. Structured analysis summary used by Express before calling Gemini.

#### `POST /query-data`

Input:

1. Dataset reference.
2. Structured query plan.

Output:

1. Text answer.
2. Optional table.
3. Optional chart config.

## 15. Data Contracts

### Dataset Metadata

```ts
type DatasetMeta = {
  id: string;
  name: string;
  fileType: "csv" | "xlsx";
  sheets: SheetMeta[];
  activeSheet: string;
  sheetCount: number;
  rowCount: number;
  columnCount: number;
  status: "uploaded" | "processing" | "ready" | "error";
  createdAt: string;
};
```

`rowCount` and `columnCount` represent the currently active sheet summary in workbook mode.

### Sheet Metadata

```ts
type SheetMeta = {
  name: string;
  key: string;
  status: "pending" | "processing" | "ready" | "empty" | "unsupported" | "error";
  rowCount?: number;
  columnCount?: number;
  message?: string;
};
```

### KPI Card

```ts
type KPI = {
  id: string;
  label: string;
  value: string | number;
  trend?: {
    direction: "up" | "down" | "flat";
    value: number;
  };
};
```

### Insight

```ts
type Insight = {
  id: string;
  type: "summary" | "trend" | "anomaly" | "quality";
  text: string;
};
```

### Chat Response

```ts
type ChatResponse = {
  answerType: "text" | "table" | "chart" | "mixed";
  message: string;
  table?: {
    columns: string[];
    rows: (string | number | boolean | null)[][];
  };
  chart?: Record<string, unknown>;
};
```

### Additional Implemented Contracts

The implemented system also uses:

1. `ChartConfig` for chart rendering contracts between backend and frontend.
2. `CleaningReport` for applied actions and warnings.
3. `SchemaProfile` for type-aware query planning and dashboard generation.
4. Delete-response contracts for dataset and sheet removal workflows.

## 16. State Management Approach

### Frontend

Use page-level data fetching with Axios and a lightweight global store for:

1. Active dataset id
2. Active sheet
3. Chat history
4. UI status such as processing or refresh states

In the current implementation, chat history is keyed by dataset and sheet context so workbook sheet switching does not mix conversations.

### Backend

Persist:

1. Dataset records
2. Processing status
3. Chat history
4. Cached dashboard artifacts

This is now implemented in PostgreSQL through Prisma-backed repository services, which avoids recalculating expensive analytics on every page refresh and makes history available after deployment.

## 17. Scalability and Performance

### Key Decisions

1. Heavy data operations stay in Python, not in Node.
2. Dashboard artifacts should be cached once analysis is complete.
3. Long-running jobs should move to async processing.
4. Large files should be streamed to storage rather than fully buffered in memory.

The current implementation already keeps analytics work in Python and caches dashboard artifacts per dataset and sheet, but still processes uploads synchronously.

### Dataset Size Strategy

1. Small and medium datasets: synchronous processing for faster UX.
2. Large datasets: background job with status polling.
3. Result caching keyed by dataset id and sheet.

### Optimization Opportunities

1. Sample preview rows instead of sending full dataframes to the frontend.
2. Use columnar file artifacts such as Parquet for cleaned internal storage.
3. Pre-aggregate chart data for the dashboard.
4. Limit chat result size and paginate tables when needed.

## 18. Error Handling Strategy

### Upload Errors

1. Unsupported file type
2. Corrupt workbook
3. Empty dataset
4. Oversized file
5. Workbook with no valid analyzable sheets

### Analysis Errors

1. No usable columns
2. Failed date parsing
3. Unsupported chart combination
4. Requested sheet not found in workbook

### Chat Errors

1. Ambiguous user question
2. Unsupported requested analysis
3. Invalid generated query plan

UX rules:

1. Errors should be friendly and actionable.
2. Retry actions should be visible.
3. Partial success should still render available insights.

## 19. Security and Guardrails

1. Never run raw generated Python or SQL.
2. Validate uploaded files by extension and, ideally, MIME type.
3. Sanitize filenames and use isolated storage paths.
4. Add request size limits.
5. Rate-limit chat and upload endpoints.
6. Store API keys in environment variables only.
7. Redact sensitive sample data before sending context to Gemini when possible.
8. Add audit logging for uploaded files, analysis jobs, and chat requests.

The current implementation already enforces safe query-plan execution, filename sanitization, and upload size limits, while stronger auth, rate limiting, and audit logging remain roadmap items.

## 20. Testing Strategy

### Target Automated Coverage

### Frontend

1. Component tests for upload, chart rendering, and chat states.
2. Page tests for navigation and API-driven loading/error states.

### Backend

1. Unit tests for controllers and service contracts.
2. Integration tests for upload, dashboard, and chat endpoints.

### Python Service

1. Unit tests for cleaning rules.
2. Unit tests for chart selection logic.
3. Query DSL validation and execution tests.
4. Multi-sheet workbook parsing tests.

### End-to-End

1. Upload sample dataset.
2. Verify dashboard generation.
3. Ask standard chat questions.
4. Confirm stable JSON contracts across services.

### Current Verification Status

The current repository includes:

1. Automated Python tests for cleaning behavior and multi-sheet workbook handling.
2. Successful backend TypeScript build verification.
3. Successful frontend production build verification.
4. Manual smoke testing for CSV and Excel upload, dashboard generation, sheet handling, chat execution, and persisted history.
5. Manual verification of sheet deletion and full dataset deletion flows.

### Workbook-Specific Test Cases

1. Upload a single-sheet Excel workbook and verify the app auto-selects that sheet, runs cleaning, and renders the dashboard without asking for sheet selection.
2. Upload a multi-sheet Excel workbook and verify all non-empty sheets are discovered, listed in the sheet selector, and individually analyzable.
3. Upload a workbook with one valid sheet and one empty sheet and verify the valid sheet is processed while the empty sheet is marked as unavailable with a clear message.
4. Upload a workbook with multiple sheets that have different schemas and verify each sheet gets its own schema profile, cleaning report, KPIs, charts, and insights.
5. Switch between sheets on the dashboard and verify the app refetches sheet-specific artifacts instead of reusing stale charts from the previous sheet.
6. Ask a chat question after changing the active sheet and verify the backend executes the query only on the currently selected sheet.
7. Upload a workbook whose sheet names contain spaces or special characters and verify sheet selection, caching keys, and chat requests still work correctly.
8. Upload a workbook with no analyzable sheets and verify the app shows a workbook-level error state with sheet-specific reasons.
9. Upload a corrupt Excel file and verify the backend returns a parsing error that the frontend presents as a recoverable upload failure.
10. Upload a workbook where one sheet is very large and another is small and verify status tracking remains sheet-aware and the UI still shows progress correctly.

## 21. Observability

1. Health endpoints for Express and FastAPI are implemented.
2. The backend health response includes Gemini provider, configuration, and model metadata.
3. Console logging is used for service startup, fallback visibility, and debugging.
4. Structured logs with request ids are recommended next.
5. Processing duration metrics and external error monitoring are recommended next.

## 22. Implementation Status

### Completed

1. Scaffold monorepo structure.
2. Set up React app shell with routing and sidebar layout.
3. Set up Express server with upload routes and FastAPI client integration.
4. Set up FastAPI app with health endpoints and file parsing utilities.
5. Define shared request and response contracts.
6. Implement CSV and Excel parsing with sheet-aware processing.
7. Build cleaning engine, schema profiler, KPI generation, summary generation, and chart generation.
8. Implement dashboard API payload and sheet switching behavior.
9. Build Upload, Dashboard, and Chart Ideas pages with responsive UI components, plus a legacy chat-route redirect.
10. Integrate Gemini-backed insight generation and query planning with deterministic fallback logic.
11. Add PostgreSQL + Prisma persistence for dataset metadata, dashboard artifacts, recent uploads, and chat history.
12. Add dataset history and persisted chat history endpoints for reopening prior uploads.
13. Add sheet deletion and full dataset deletion flows with cascading cleanup.
14. Refine the UI with a simplified upload page, compact dashboard header, responsive sheet manager, and improved chat layout.
15. Add sample datasets, Python tests, and setup documentation.

### Partially Completed

1. Dashboard caching is implemented, but cleaned binary artifacts still live on local disk rather than object storage.
2. Health checks are implemented.
3. Basic smoke testing and Python automated tests are in place.

### Not Yet Implemented

1. Background job queue for large datasets.
2. Authentication and authorization.
3. Advanced observability stack.
4. Deployment automation and infrastructure definitions.
5. Shared object storage for horizontally scaled backend instances.

## 23. Engineering Approach Used

### Guiding Principles

1. Keep AI grounded in deterministic analytics, not raw guesses.
2. Make Node the orchestration boundary and Python the analytics engine.
3. Design the frontend around reusable cards, panels, and data-driven chart rendering.
4. Define strong JSON contracts first so services can evolve independently.

### Build Order Used

The product was implemented in this order:

1. Shared contracts and repository structure.
2. Upload flow and dataset lifecycle.
3. Cleaning and analysis engine.
4. Dashboard payload generation.
5. Dashboard UI rendering.
6. AI insights generation.
7. Chat query planning and execution.
8. Production hardening, caching, and tests.

### Why This Order Worked

1. The dashboard depends on reliable cleaned data and stable contracts.
2. The chat feature is the highest-risk AI feature, so it should sit on top of proven schema and analytics infrastructure.
3. Insight generation becomes much more reliable once analysis summaries already exist.

## 24. Risks and Mitigations

### Risk: AI generates invalid or unsafe queries

Mitigation:
Use a constrained JSON DSL, schema-aware validation, and deterministic execution only.

### Risk: Large datasets create slow processing

Mitigation:
Use async jobs, artifact caching, Parquet storage, and progressive status updates.

### Risk: Low-quality insights from vague prompts

Mitigation:
Prompt only with structured computed metrics and require concise grounded outputs.

### Risk: Excel files with many inconsistent sheets

Mitigation:
Treat sheets as separate analysis contexts and let the user switch sheets in the UI.

## 25. Delivered Artifacts

1. Production-grade monorepo structure.
2. React frontend with Upload, Dashboard, and Chat pages.
3. Express API server with modular routes, controllers, and services.
4. FastAPI analytics service with cleaning, analysis, charts, summary, and query endpoints.
5. Prisma schema and PostgreSQL-backed persistence for dataset, sheet, dashboard, and chat records.
6. Sample CSV and Excel datasets for testing, including a workbook with multiple sheets and mixed schema quality.
7. README with setup and run instructions.
8. Environment example files.
9. Python tests for core workflows and verified local smoke-test coverage.

## 26. Recommended Next Step

The next practical step is to harden the current implementation for production use:

1. Move uploaded and cleaned file artifacts from local disk to shared object storage.
2. Add async job processing for large datasets and long-running workbook analysis.
3. Add authentication, request-level authorization, and rate limiting.
4. Add structured observability, deployment configuration, and environment-specific infrastructure.
5. Reduce frontend bundle size with route-level code splitting.
