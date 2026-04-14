export type SheetStatus =
  | "pending"
  | "processing"
  | "ready"
  | "empty"
  | "unsupported"
  | "error";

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
  status: "uploaded" | "processing" | "ready" | "error";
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

export interface DashboardPayload {
  dataset: DatasetMeta;
  activeSheet: SheetMeta;
  kpis: KPI[];
  charts: ChartConfig[];
  insights: Insight[];
  suggestedQuestions: string[];
  cleaningReport: {
    actions: string[];
    warnings: string[];
  };
  schemaProfile: SchemaProfile;
}

export interface ChatAnswer {
  answerType: "text" | "table" | "chart" | "mixed";
  message: string;
  table?: {
    columns: string[];
    rows: (string | number | boolean | null)[][];
  } | null;
  chart?: ChartConfig | null;
}

export interface ChatThreadMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  answer?: ChatAnswer;
}

export interface PersistedChatMessage {
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  answerType?: ChatAnswer["answerType"];
  table?: ChatAnswer["table"];
  chart?: ChatAnswer["chart"];
}

export interface DeleteSheetResponse {
  datasetDeleted: boolean;
  deletedSheet: {
    key: string;
    name: string;
  };
  dataset?: DatasetMeta;
}

export interface DeleteDatasetResponse {
  datasetDeleted: boolean;
  deletedDataset: {
    id: string;
    name: string;
  };
}
