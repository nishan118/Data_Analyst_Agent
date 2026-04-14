# Project Submission Documentation

## AI-Powered Data Analysis Agent

## 1. Submission Overview

This document accompanies the project submission based on the assignment brief in `CSTE Assignment_ Full Stack .pdf`.

The project presented here is an **AI-Powered Data Analysis Agent**, a full-stack web application that allows users to upload raw CSV or Excel datasets and automatically:

1. Clean the data
2. Analyze the dataset
3. Generate charts and KPI dashboards
4. Produce AI-generated insights
5. Discover additional chart directions from the detected schema

This project combines **full-stack engineering**, **data processing**, **AI-assisted analytics**, and **agentic problem-solving**. It was designed not as a simple CRUD application, but as an intelligent analytics system that can reason about uploaded data, automate repetitive analysis work, and help users extract business value from raw files more quickly.

## 2. Assignment Mapping

The assignment asked for a project built using **agentic ideas**, such as:

1. cloud code
2. autonomous workflows
3. AI agents
4. Codex
5. similar modern agentic tools

This project meets that requirement in two complementary ways:

1. It was **built using an agentic development workflow**, where design, architecture, implementation, debugging, deployment planning, and documentation were all structured using modern AI-assisted software engineering practices.
2. The application itself contains an **AI-driven analysis pipeline**, where the system interprets uploaded data, generates structured summaries, produces insights, and recommends useful next-step analysis directions from the detected schema.

## 3. Problem Statement

### 3.1 What Problem Was Being Solved

Most people work with data in raw spreadsheet or CSV form, but extracting meaningful insights from that data usually requires:

1. cleaning inconsistent columns
2. fixing data types
3. handling missing values
4. building charts manually
5. calculating metrics manually
6. knowing SQL, Excel formulas, Pandas, or BI tools

This creates a major gap between **having data** and **being able to use data effectively**.

The problem I wanted to solve was:

**How can we make raw datasets immediately useful for users who may not be data analysts, by automating cleaning, dashboard generation, insight generation, and guided exploration in one application?**

### 3.2 Why This Problem Was Chosen

I chose this problem because it sits at the intersection of:

1. full-stack engineering
2. data engineering
3. AI systems design
4. product UX

It is a meaningful real-world problem because many teams receive data in spreadsheets or CSV exports, but do not have enough time, tooling, or expertise to analyze it properly. Existing business intelligence tools are powerful, but they often assume users already know how to model data, build visualizations, or define metrics.

This project reduces that friction by creating a system that behaves more like an intelligent analyst:

1. it understands the dataset
2. it prepares the dataset
3. it decides which analysis is useful
4. it presents findings in a dashboard
5. it suggests what the user should explore next

## 4. Your Approach and Thought Process

### 4.1 How the Problem Was Broken Down

Instead of treating the solution as "just build a dashboard app," I broke the problem into a series of systems:

1. **Data ingestion**
   The system must accept CSV and Excel files, including Excel workbooks with multiple sheets.

2. **Data cleaning**
   The system must normalize messy data before any analysis is attempted.

3. **Schema understanding**
   The app must understand whether columns are numeric, categorical, datetime, boolean, or mixed.

4. **Analysis planning**
   The app must decide which metrics, trends, and charts are relevant without forcing the user to configure everything manually.

5. **Insight generation**
   Statistical output must be translated into human-readable insight.

6. **Guided exploration**
   Users should be able to understand what visuals and comparisons the dataset supports without guessing the right fields manually.

7. **Frontend usability**
   The application should feel like a real product, not a prototype. Uploading, viewing dashboards, and exploring chart ideas should all feel intuitive and clean.

### 4.2 Why the Approach Was Unique

What makes the approach distinctive is that the system is neither purely AI-driven nor purely rules-driven. It combines both in a controlled way.

The guiding design principle was:

**Use deterministic logic for data correctness, and use AI only where interpretation and human-friendly communication matter most.**

That led to several important decisions:

1. The system never executes raw model-generated Python code.
2. Data cleaning and statistical calculations are done deterministically with Pandas.
3. AI is used for insight wording and structured query planning, not for raw computation.
4. Any AI-driven query planning is converted into a constrained JSON query plan instead of arbitrary code.
5. Excel sheets are treated as separate analysis contexts so the system can handle inconsistent workbook schemas safely.

### 4.3 Thought Process Behind the Architecture

I chose a **three-layer architecture**:

1. **React frontend**
   Responsible for user interaction, visualization, and guided exploration UI.

2. **Node.js + Express backend**
   Responsible for orchestration, session flow, API contracts, file upload handling, and AI gateway behavior.

3. **Python + FastAPI analytics service**
   Responsible for data cleaning, profiling, statistics, chart generation, and structured query execution.

This separation was intentional:

1. Node.js is good at orchestration and API management.
2. Python is better suited for data operations with Pandas and NumPy.
3. React is ideal for a modern dashboard and guided analytics user experience.

This architecture also improves maintainability, because each layer has a clear responsibility and can evolve independently without weakening the rest of the system.

## 5. Tech Stack

## 5.1 Frontend

1. **React**
   Used to build a component-driven user interface.

2. **TypeScript**
   Used for strong typing, safer refactoring, and cleaner API contracts.

3. **Tailwind CSS**
   Used for rapid UI composition and a modern dashboard design system.

4. **Recharts**
   Used for bar charts, line charts, scatter plots, and histogram-style visualizations.

5. **Axios**
   Used for API communication between frontend and backend.

6. **React Router**
   Used for routing across Upload, Dashboard, and Chart Ideas pages.

7. **Zustand**
   Used for lightweight client-side state management for dataset and sheet context.

## 5.2 Backend

1. **Node.js**
   Used for the main API runtime.

2. **Express**
   Used to build the orchestration layer and REST endpoints.

3. **TypeScript**
   Used to keep backend services typed and easier to maintain.

4. **Multer**
   Used for multipart file uploads.

5. **Prisma**
   Used as the database ORM and schema management layer.

6. **PostgreSQL**
   Used to persist dataset metadata, dashboard artifacts, recent upload history, and related analysis records.

7. **UUID**
   Used to generate dataset identifiers.

## 5.3 Python Analytics Service

1. **FastAPI**
   Used for high-performance Python APIs.

2. **Pandas**
   Used for data cleaning, aggregation, profiling, and query execution.

3. **NumPy**
   Used for statistical operations such as histogram generation.

4. **OpenPyXL**
   Used for Excel workbook support.

5. **PyArrow**
   Used to store cleaned artifacts in Parquet format.

## 5.4 AI and Agentic Tools

1. **Google Gemini API**
   Used for AI-generated insights and optional structured query planning in backend services, with deterministic fallback behavior when the API key is not configured or the model call fails.

2. **Codex / agentic coding workflow**
   Used during system design, implementation planning, coding, validation, debugging, and documentation generation.

## 5.5 Why This Stack Was Chosen

The stack was selected to balance:

1. speed of development
2. production realism
3. maintainability
4. strong data tooling
5. clean frontend UX

## 6. Build Explanation

## 6.1 High-Level System Flow

The application works in the following sequence:

1. A user uploads a CSV or Excel file.
2. The backend receives the file and creates a dataset record.
3. The backend sends the file path to the Python analytics service.
4. The Python service parses the file and processes each sheet separately.
5. The data is cleaned and profiled.
6. KPIs, summaries, and chart configurations are generated.
7. A structured summary is optionally sent to Gemini to generate readable insights.
8. The frontend renders dashboard cards, charts, insights, and cleaning information.
9. The user can open the Chart Ideas view for the selected sheet.
10. The frontend uses the detected schema to show recommended chart combinations, grouped columns, and field references.
11. Backend chat APIs remain available for natural-language query execution, even though the current v1 UI emphasizes dashboard and Chart Ideas workflows.
12. The user can use those recommendations and APIs to decide what visual or comparison to build next.

## 6.2 Frontend Pages

### Upload Page

The Upload page is the entry point for the application.

It includes:

1. drag-and-drop upload
2. inline progress indication
3. in-card status messaging
4. supported file-type guidance
5. a recent-datasets section for reopening or deleting earlier uploads

Its purpose is to make data ingestion simple and approachable while still feeling like a polished analytics product.

### Dashboard Page

The Dashboard page is the main analytics workspace.

It contains:

1. a compact automated-dashboard header with dataset name and primary actions
2. KPI cards
3. auto-generated charts
4. AI-generated insights
5. cleaning actions
6. warnings
7. sheet selection for workbooks
8. responsive sheet management with per-sheet deletion
9. full dataset deletion from the dashboard

This page was designed to answer the question:

**What is the fastest useful summary of this dataset?**

### Chart Ideas Page

The Chart Ideas page helps users understand what else they can build from the currently selected sheet.

The interface supports:

1. schema-based chart recommendations
2. grouped column summaries for numeric, categorical, date, and boolean fields
3. a full detected-column reference panel
4. active-sheet switching
5. a direct path back to the dashboard

## 6.3 Backend Workflow

The backend acts as the orchestration layer.

Its responsibilities include:

1. receiving uploads
2. saving files
3. creating dataset records
4. calling the Python service
5. calling Gemini when configured for insight generation and safe query planning
6. returning frontend-friendly responses
7. storing dataset metadata, dashboard artifacts, chat history, and related analysis records in PostgreSQL through Prisma
8. exposing recent-dataset, dashboard, and chat APIs
9. handling sheet deletion and full dataset deletion with cascading cleanup

The backend is intentionally not responsible for heavy data processing. That responsibility is delegated to Python, which keeps the orchestration layer lean and easier to maintain.

Because dataset metadata and dashboard artifacts are stored centrally in PostgreSQL, a deployed version of the app can be opened from other devices and still show recent uploads and generated dashboards.

## 6.4 Python Analytics Workflow

The FastAPI service performs the core analytics operations.

These include:

1. CSV parsing
2. Excel workbook parsing
3. multi-sheet handling
4. column normalization
5. missing-value handling
6. duplicate removal
7. schema profiling
8. KPI generation
9. trend analysis
10. outlier detection
11. chart generation
12. safe query-plan execution

This service is the analytical engine of the application.

## 6.5 Multi-Sheet Excel Handling

One of the important real-world requirements was support for Excel files with multiple sheets.

The implemented behavior is:

1. CSV is treated as a single dataset context.
2. Excel workbooks can contain one or more sheets.
3. Each valid sheet is processed independently.
4. Empty sheets are marked as `empty`.
5. The first valid non-empty sheet becomes the default active sheet.
6. Users can switch sheets from the dashboard.
7. Dashboard and chart-idea guidance are always scoped to the currently selected sheet.

This makes the application significantly more robust than solutions that assume every upload contains only one clean table.

## 6.6 AI Agent Logic

The system follows an AI-agent style pipeline:

1. **Understanding**
   Detect schema, data types, missing values, and candidate analysis paths.

2. **Planning**
   Decide what KPIs, trends, charts, and summaries to generate.

3. **Execution**
   Use deterministic Pandas logic to perform calculations.

4. **Insight Generation**
   Convert structured summaries into readable business insight.

5. **Guided Output**
   Convert schema understanding into chart suggestions and future-safe analysis directions.

## 6.7 Safe Query Execution Design

For any AI-assisted query behavior, I explicitly avoided allowing raw AI-generated code execution.

Instead, the application uses a **structured JSON query plan DSL**.

That means the AI can only request allowed operations such as:

1. filtering
2. grouping
3. aggregation
4. sorting
5. limiting
6. time bucketing

The plan is then validated against the known schema before execution.

This makes the system:

1. safer
2. easier to debug
3. more production-friendly
4. less prone to hallucinated code or unsafe behavior

## 7. Key Features

The core features of the application are:

1. **File Upload**
   Supports CSV and Excel files.

2. **Multi-Sheet Workbook Support**
   Handles workbooks with multiple sheets and separate analysis contexts.

3. **Automatic Data Cleaning**
   Normalizes columns, fills missing values, fixes data types, trims strings, and removes duplicates.

4. **Schema Profiling**
   Detects numeric, categorical, datetime, and boolean columns.

5. **Dashboard Generation**
   Automatically creates KPI cards and relevant charts.

6. **AI Insights**
   Produces narrative summaries grounded in computed statistics.

7. **Schema-Aware Chart Ideas**
   Helps users see which additional charts and comparisons make sense for the active sheet.

8. **History and Data Management**
   Users can reopen previous uploads, delete full datasets, and delete individual sheets from workbook-based datasets.

9. **Clean Product UI**
   Includes sidebar navigation, loading states, transitions, card layouts, and responsive pages.

## 8. What Makes This Project Agentic

This project is agentic in both **development methodology** and **application behavior**.

### 8.1 Agentic Development

The system was built using modern AI-assisted engineering workflows where:

1. architecture was designed iteratively
2. implementation was broken into systems
3. coding was accelerated using Codex-style support
4. debugging was handled through guided diagnosis
5. documentation and deployment planning were generated systematically

This reflects a modern engineering workflow in which the developer remains the decision-maker while using AI as a force multiplier for speed, breadth, and iteration quality.

### 8.2 Agentic Product Behavior

The application also behaves like an analytical agent:

1. it interprets uploaded data
2. it decides what summary is useful
3. it produces automated analysis
4. it translates schema into recommendations
5. it presents findings in the most useful output format

This pushes the product beyond a static dashboard and toward an autonomous analytics assistant.

## 9. Challenges and How They Were Solved

### 9.1 Handling Messy Input Data

Raw files are often inconsistent.

To solve this:

1. column names are normalized
2. strings are trimmed
3. missing values are filled intelligently
4. types are inferred using heuristics

### 9.2 Supporting Multi-Sheet Excel Files

Many Excel files are not a single flat table.

To solve this:

1. each sheet is parsed individually
2. empty sheets are handled explicitly
3. dashboards and chart suggestions are keyed by sheet

### 9.3 Keeping AI Safe and Reliable

LLM output can be wrong or unsafe if trusted blindly.

To solve this:

1. statistical computation stays deterministic
2. AI is used only for interpretation and structured planning
3. query plans are validated before execution

### 9.4 Building a Product-Quality UI

It was important that the app not feel like a raw engineering prototype.

To solve this:

1. the UI uses structured layouts
2. cards and panels are consistent
3. loading skeletons and error states are included
4. the app is responsive across screen sizes

## 10. Why This Project Matters

This project matters because it addresses a practical, high-value problem:

1. many users have data
2. few users have an efficient path from raw data to insight

A key strength of the project is that it does not stop at visualization. It combines:

1. data ingestion
2. cleaning
3. automated analytics
4. AI-generated interpretation
5. schema-guided exploration

It demonstrates not only the ability to build a full-stack product, but also the ability to design a system that uses AI responsibly, safely, and meaningfully.

It is meaningful because it reflects real product thinking:

1. not just "Can I build this?"
2. but "How should this work safely, clearly, and usefully for real users?"

## 11. Project Architecture Summary

### Frontend

1. React + TypeScript application
2. Vite build setup
3. Tailwind-based UI system
4. Recharts integration for visualizations
5. Zustand state management

### Backend

1. Express API
2. upload handling
3. dataset/session orchestration
4. Gemini integration with fallback behavior
5. Prisma-backed PostgreSQL persistence

### Analytics Service

1. FastAPI
2. Pandas and NumPy analytics engine
3. Parquet artifact generation
4. schema profiling and query execution

### Storage

1. PostgreSQL for dataset metadata, dashboard artifacts, recent uploads, and related analysis records
2. local persistent storage in `backend/storage`
3. uploaded source files
4. cleaned data artifacts
5. cascading cleanup when datasets or sheets are deleted

## 12. Testing and Validation

The project was validated using:

1. frontend production build verification
2. backend TypeScript build verification
3. Python test execution
4. smoke testing for:
   - upload flow
   - multi-sheet workbook handling
   - dashboard generation
   - chart rendering
   - chart-ideas rendering
   - persisted dataset history and dashboard availability
   - sheet deletion
   - full dataset deletion

This shows that the project is not only conceptually complete, but also practically runnable and verifiable.

## 13. Current Limitations

The current version is strong as a working full-stack system, but there are still clear production-hardening opportunities.

Current limitations include:

1. uploaded files and cleaned artifacts still live on local server storage instead of shared object storage
2. no background queue for very large datasets
3. no authentication layer yet
4. limited observability compared to large production systems
5. single-instance deployment is still safest until shared/object storage is added

These are explicit, documented tradeoffs rather than accidental omissions.

## 14. Future Improvements

The most important next improvements would be:

1. object storage for uploaded and cleaned files
2. Redis and job queues for long-running tasks
3. authentication and authorization
4. containerized deployment
5. structured observability and tracing
6. larger test coverage for frontend and backend integration
7. production migration workflow and database backup strategy

## 15. Conclusion

This project demonstrates:

1. strong full-stack engineering capability
2. clear systems thinking
3. safe AI integration
4. modern agentic workflow adoption
5. product-oriented decision making

The AI-Powered Data Analysis Agent is not just a dashboard application. It is an intelligent analytics system designed to reduce the gap between raw files and actionable insight.

It reflects how I approach engineering problems:

1. break the system down clearly
2. use the right tool for each layer
3. apply AI where it adds value
4. keep correctness and safety grounded in deterministic logic
5. focus on delivering something genuinely useful

## 16. Loom Video Guidance

The assignment requires a Loom video. A strong 5 to 10 minute Loom structure for this project would be:

1. **Introduction**
   Introduce the project, the target user problem, and the overall outcome.

2. **Problem Statement**
   Explain why raw datasets are difficult for most users to analyze and why guided analytics matters.

3. **Architecture**
   Show the frontend, backend, and Python analytics service structure and explain why the responsibilities are separated.

4. **Demo**
   Upload a sample CSV or Excel file.
   Show the dashboard.
   Switch sheets if using Excel.
   Open Chart Ideas and explain how the detected columns guide further analysis.

5. **Thought Process**
   Explain why orchestration was separated from analytics, why safety constraints were important, and why multi-sheet handling mattered.

6. **Why It Matters**
   Close with the practical value of the project and what it demonstrates about your engineering approach.

## 17. Suggested Submission Package

For submission, I recommend including:

1. this written document
2. the Loom video link
3. the GitHub repository link if allowed
4. optionally, 2 to 3 screenshots of:
   - Upload page
   - Dashboard page
   - Chart Ideas page

## 18. Supporting Project Files

The following files support this submission:

1. [Project Design Document](docs/AI_DATA_ANALYSIS_AGENT_DESIGN.md)
2. [Deployment Guide](docs/DEPLOYMENT_GUIDE.md)
3. [Project README](README.md)

These documents provide additional technical depth for reviewers who want to inspect the architecture, deployment strategy, or implementation details more closely.
