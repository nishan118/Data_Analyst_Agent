export type SheetStatus =
  | "pending"
  | "processing"
  | "ready"
  | "empty"
  | "unsupported"
  | "error";

export type DatasetStatus = "uploaded" | "processing" | "ready" | "error";

export interface SheetMeta {
  name: string;
  key: string;
  status: SheetStatus;
  rowCount?: number;
  columnCount?: number;
  message?: string;
}

export interface DatasetMeta {
  id: string;
  name: string;
  fileType: "csv" | "xlsx";
  sheets: SheetMeta[];
  activeSheet: string;
  sheetCount: number;
  rowCount: number;
  columnCount: number;
  status: DatasetStatus;
  createdAt: string;
}

export interface KPI {
  id: string;
  label: string;
  value: string | number;
  trend?: {
    direction: "up" | "down" | "flat";
    value: number;
  };
}

export interface Insight {
  id: string;
  type: "summary" | "trend" | "anomaly" | "quality" | "recommendation";
  text: string;
  title?: string;
  priority?: "high" | "medium" | "low";
  evidence?: string[];
  actions?: string[];
}

export interface ChartMeta {
  description?: string;
  lens?: string;
  businessQuestion?: string;
  takeaway?: string;
  valueFormat?: "number" | "percent";
}

export interface ChartConfig {
  id: string;
  title: string;
  type: "bar" | "line" | "area" | "scatter" | "histogram";
  xKey?: string;
  yKeys?: string[];
  categoryKey?: string;
  valueKey?: string;
  series: Record<string, string | number | boolean | null>[];
  meta?: ChartMeta;
}

export interface TableResult {
  columns: string[];
  rows: (string | number | boolean | null)[][];
}

export interface ChatResponsePayload {
  answerType: "text" | "table" | "chart" | "mixed";
  message: string;
  table?: TableResult;
  chart?: ChartConfig | null;
}

export interface CleaningReport {
  actions: string[];
  warnings: string[];
}

export interface SchemaColumnProfile {
  name: string;
  normalizedName: string;
  inferredType: "numeric" | "categorical" | "datetime" | "boolean" | "mixed" | "unknown";
  nullCount: number;
  uniqueCount: number;
  sampleValues: (string | number | boolean | null)[];
}

export interface SchemaProfile {
  columns: SchemaColumnProfile[];
  numericColumns: string[];
  categoricalColumns: string[];
  dateColumns: string[];
  booleanColumns: string[];
}

export interface DashboardPayload {
  dataset: DatasetMeta;
  activeSheet: SheetMeta;
  kpis: KPI[];
  charts: ChartConfig[];
  insights: Insight[];
  suggestedQuestions: string[];
  cleaningReport: CleaningReport;
  schemaProfile: SchemaProfile;
}

export interface SheetRecord {
  name: string;
  key: string;
  status: SheetStatus;
  cleanedPath?: string;
  rowCount: number;
  columnCount: number;
  message?: string;
  sampleRows: Record<string, string | number | boolean | null>[];
  cleaningReport: CleaningReport;
  schemaProfile: SchemaProfile;
}

export interface ChatMessage {
  role: "user" | "assistant";
  sheet: string;
  content: string;
  createdAt: string;
  answerType?: ChatResponsePayload["answerType"];
  table?: TableResult;
  chart?: ChartConfig | null;
  executedPlan?: StructuredQueryPlan;
}

export interface DatasetRecord {
  id: string;
  originalName: string;
  filePath: string;
  fileType: "csv" | "xlsx";
  meta: DatasetMeta;
  sheets: Record<string, SheetRecord>;
  dashboards: Record<string, Omit<DashboardPayload, "dataset">>;
  chatHistory: Record<string, ChatMessage[]>;
  createdAt: string;
  updatedAt: string;
}

export interface CleanDataResponse {
  dataset_id: string;
  file_type: "csv" | "xlsx";
  default_sheet: string;
  sheets: Array<{
    name: string;
    key: string;
    status: SheetStatus;
    row_count: number;
    column_count: number;
    message?: string;
    cleaned_path?: string;
    cleaning_report: CleaningReport;
    schema_profile: SchemaProfile;
    sample_rows: Record<string, string | number | boolean | null>[];
  }>;
}

export interface AnalysisResponse {
  kpis: KPI[];
  statistics: Record<string, unknown>;
  schema_profile: SchemaProfile;
  cleaning_report: CleaningReport;
  suggested_questions: string[];
}

export interface ChartGenerationResponse {
  charts: ChartConfig[];
}

export interface SummaryResponse {
  summary: Record<string, unknown>;
}

export interface StructuredQueryPlan {
  intent: "aggregation" | "filter" | "summary" | "ranking" | "trend";
  dataset_id: string;
  sheet: string;
  filters?: Array<{
    column: string;
    operator: "equals" | "contains" | "gt" | "gte" | "lt" | "lte";
    value: string | number | boolean;
  }>;
  group_by?: string[];
  metrics?: Array<{
    column: string;
    operation: "sum" | "mean" | "count" | "min" | "max" | "median";
    alias: string;
  }>;
  sort?: Array<{
    column: string;
    direction: "asc" | "desc";
  }>;
  limit?: number;
  time_bucket?: "day" | "week" | "month" | "quarter" | "year";
  response_type?: "text" | "table" | "chart" | "mixed";
  chart_type?: "bar" | "line" | "scatter";
  explanation?: string;
}

export interface QueryExecutionResponse extends ChatResponsePayload {
  executedPlan: StructuredQueryPlan;
}

export interface UploadContext {
  datasetId: string;
  originalName: string;
  fileType: "csv" | "xlsx";
  filePath: string;
}

export interface DatasetFileRecord {
  originalFilename: string;
  mimeType?: string;
  sizeBytes: number;
  storagePath: string;
}
