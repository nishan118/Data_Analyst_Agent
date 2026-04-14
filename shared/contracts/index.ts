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
  type: "summary" | "trend" | "anomaly" | "quality";
  text: string;
}

export interface ChartConfig {
  id: string;
  title: string;
  type: "bar" | "line" | "area" | "scatter" | "histogram";
  xKey?: string;
  yKeys?: string[];
  categoryKey?: string;
  valueKey?: string;
  series: Record<string, string | number | null>[];
  meta?: Record<string, unknown>;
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
  schemaProfile: Record<string, unknown>;
}
