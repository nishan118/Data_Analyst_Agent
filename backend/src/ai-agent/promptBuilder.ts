import { ChatMessage, SchemaColumnProfile, SchemaProfile, StructuredQueryPlan } from "../types";

export function buildInsightPrompt(summary: Record<string, unknown>) {
  return {
    system: [
      "You are an analytics copilot.",
      "Return strict JSON only.",
      "Ground every observation in the supplied structured summary.",
      "Do not invent numbers."
    ].join(" "),
    user: JSON.stringify({
      task: "Generate concise dashboard insights.",
      response_shape: {
        executiveSummary: "string",
        insights: [
          {
            type: "summary | trend | anomaly | quality",
            text: "string"
          }
        ],
        suggestedQuestions: ["string"]
      },
      summary
    })
  };
}

export function buildQueryPlanPrompt(input: {
  datasetId: string;
  sheet: string;
  question: string;
  schema: SchemaProfile;
  sampleRows: Record<string, unknown>[];
  history: ChatMessage[];
}) {
  return {
    system: [
      "You translate natural language data questions into a safe JSON query plan.",
      "Return strict JSON only.",
      "Only reference columns that exist in the schema.",
      "Prefer concise valid plans over complicated ones."
    ].join(" "),
    user: JSON.stringify({
      task: "Create a structured query plan for a pandas-based execution engine.",
      response_shape: {
        intent: "aggregation | filter | summary | ranking | trend",
        dataset_id: "string",
        sheet: "string",
        filters: [
          {
            column: "string",
            operator: "equals | contains | gt | gte | lt | lte",
            value: "string | number | boolean"
          }
        ],
        group_by: ["string"],
        metrics: [
          {
            column: "string",
            operation: "sum | mean | count | min | max | median",
            alias: "string"
          }
        ],
        sort: [
          {
            column: "string",
            direction: "asc | desc"
          }
        ],
        limit: 10,
        time_bucket: "day | week | month | quarter | year",
        response_type: "text | table | chart | mixed",
        chart_type: "bar | line | scatter",
        explanation: "string"
      },
      allowed_columns: input.schema.columns.map((column) => ({
        name: column.name,
        inferredType: column.inferredType
      })),
      sample_rows: input.sampleRows,
      history: input.history.slice(-6),
      question: input.question,
      dataset_id: input.datasetId,
      sheet: input.sheet
    })
  };
}

export function stripJsonEnvelope(content: string) {
  const fenced = content.match(/```json\s*([\s\S]*?)```/i);

  if (fenced?.[1]) {
    return fenced[1].trim();
  }

  const braceStart = content.indexOf("{");
  const braceEnd = content.lastIndexOf("}");

  if (braceStart >= 0 && braceEnd > braceStart) {
    return content.slice(braceStart, braceEnd + 1);
  }

  return content.trim();
}

type AggregateOperation = "sum" | "mean" | "count" | "min" | "max" | "median";

type ColumnDescriptor = {
  name: string;
  normalized: string;
  tokens: string[];
  inferredType: SchemaColumnProfile["inferredType"];
};

const STOP_WORDS = new Set([
  "a",
  "all",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "can",
  "for",
  "from",
  "give",
  "how",
  "i",
  "in",
  "is",
  "it",
  "me",
  "my",
  "of",
  "on",
  "or",
  "show",
  "tell",
  "the",
  "this",
  "to",
  "what",
  "when",
  "where",
  "who",
  "with"
]);

export function basicFallbackPlan(input: {
  datasetId: string;
  sheet: string;
  question: string;
  schema: SchemaProfile;
  sampleRows: Record<string, unknown>[];
}): StructuredQueryPlan | null {
  const normalizedQuestion = normalizeText(input.question);
  if (!normalizedQuestion) {
    return null;
  }

  if (containsUnsupportedIntent(normalizedQuestion)) {
    return null;
  }

  const columns = buildColumnDescriptors(input.schema.columns);
  const numericColumns = columns.filter((column) => input.schema.numericColumns.includes(column.name));
  const categoricalColumns = columns.filter((column) =>
    input.schema.categoricalColumns.includes(column.name)
  );
  const dateColumns = columns.filter((column) => input.schema.dateColumns.includes(column.name));
  const topMatch = normalizedQuestion.match(/\btop\s+(\d+)\b/);
  const limit = topMatch ? Number(topMatch[1]) : 10;
  const timeBucket = inferTimeBucket(normalizedQuestion);
  const filters = extractSampleValueFilters(normalizedQuestion, input.sampleRows, columns);
  const summaryOperation = inferSummaryOperation(normalizedQuestion);
  const explicitMetricPhrase = extractMetricPhrase(normalizedQuestion);
  const explicitDimensionPhrase = extractDimensionPhrase(normalizedQuestion);
  const mentionedMetricColumn = findMentionedColumn(normalizedQuestion, numericColumns);
  const mentionedDimensionColumn = findMentionedColumn(normalizedQuestion, categoricalColumns);
  const explicitMetricColumn =
    explicitMetricPhrase != null
      ? matchColumnFromPhrase(explicitMetricPhrase, numericColumns) ?? mentionedMetricColumn
      : mentionedMetricColumn;
  const explicitDimensionColumn =
    explicitDimensionPhrase != null
      ? matchColumnFromPhrase(explicitDimensionPhrase, categoricalColumns) ?? mentionedDimensionColumn
      : mentionedDimensionColumn;
  const explicitDateColumn = findMentionedColumn(normalizedQuestion, dateColumns);
  const primaryMetric = pickPreferredColumn(numericColumns, [
    "sales",
    "revenue",
    "amount",
    "price",
    "profit",
    "quantity",
    "total"
  ]);
  const primaryDate = pickPreferredColumn(dateColumns, ["date", "order", "created", "time", "month"]);

  if (explicitMetricPhrase && !explicitMetricColumn) {
    return null;
  }

  if (explicitDimensionPhrase && !explicitDimensionColumn) {
    return null;
  }

  if (isTrendQuestion(normalizedQuestion)) {
    const metricColumn = explicitMetricColumn ?? primaryMetric;
    const dateColumn = explicitDateColumn ?? primaryDate;

    if (!metricColumn || !dateColumn) {
      return null;
    }

    return {
      intent: "trend",
      dataset_id: input.datasetId,
      sheet: input.sheet,
      filters,
      group_by: [dateColumn.name],
      metrics: [
        {
          column: metricColumn.name,
          operation: summaryOperation === "count" ? "count" : summaryOperation === "sum" ? "sum" : "mean",
          alias:
            summaryOperation === "count"
              ? `count_${metricColumn.name}`
              : summaryOperation === "sum"
                ? `total_${metricColumn.name}`
                : `average_${metricColumn.name}`
        }
      ],
      sort: [{ column: dateColumn.name, direction: "asc" }],
      limit: 24,
      response_type: "chart",
      chart_type: "line",
      time_bucket: timeBucket ?? "month",
      explanation: "Show the metric trend over time."
    };
  }

  if (isRankingQuestion(normalizedQuestion)) {
    const dimensionColumn = explicitDimensionColumn ?? inferSingleTokenDimension(normalizedQuestion, categoricalColumns);
    const metricColumn = explicitMetricColumn ?? primaryMetric;

    if (!dimensionColumn || !metricColumn) {
      return null;
    }

    return {
      intent: "ranking",
      dataset_id: input.datasetId,
      sheet: input.sheet,
      filters,
      group_by: [dimensionColumn.name],
      metrics: [
        {
          column: metricColumn.name,
          operation: "sum",
          alias: `total_${metricColumn.name}`
        }
      ],
      sort: [{ column: `total_${metricColumn.name}`, direction: inferRankingDirection(normalizedQuestion) }],
      limit,
      response_type: "mixed",
      chart_type: "bar",
      explanation: "Rank groups using the selected metric."
    };
  }

  if (isComparisonQuestion(normalizedQuestion)) {
    const dimensionColumn = explicitDimensionColumn;
    const metricColumn = explicitMetricColumn ?? primaryMetric;

    if (!dimensionColumn || !metricColumn) {
      return null;
    }

    return {
      intent: "aggregation",
      dataset_id: input.datasetId,
      sheet: input.sheet,
      filters,
      group_by: [dimensionColumn.name],
      metrics: [
        {
          column: metricColumn.name,
          operation: summaryOperation === "mean" ? "mean" : "sum",
          alias:
            summaryOperation === "mean"
              ? `average_${metricColumn.name}`
              : `total_${metricColumn.name}`
        }
      ],
      sort: [
        {
          column:
            summaryOperation === "mean"
              ? `average_${metricColumn.name}`
              : `total_${metricColumn.name}`,
          direction: "desc"
        }
      ],
      limit: 20,
      response_type: "mixed",
      chart_type: "bar",
      explanation: "Compare grouped values for the selected metric."
    };
  }

  if (isFilteredTableQuestion(normalizedQuestion, filters.length > 0)) {
    return {
      intent: "filter",
      dataset_id: input.datasetId,
      sheet: input.sheet,
      filters,
      group_by: [],
      metrics: [],
      sort: [],
      limit: 20,
      response_type: "table",
      explanation: "Show filtered rows from the dataset."
    };
  }

  if (isCountQuestion(normalizedQuestion)) {
    return {
      intent: "summary",
      dataset_id: input.datasetId,
      sheet: input.sheet,
      filters,
      metrics: [
        {
          column: "__rows__",
          operation: "count",
          alias: "row_count"
        }
      ],
      response_type: "text",
      explanation: "Count matching rows."
    };
  }

  if (isSummaryQuestion(normalizedQuestion)) {
    const metricColumn = explicitMetricColumn ?? primaryMetric;

    if (!metricColumn) {
      return null;
    }

    const operations = inferSummaryOperations(normalizedQuestion);
    if (!operations.length) {
      return null;
    }

    return {
      intent: "summary",
      dataset_id: input.datasetId,
      sheet: input.sheet,
      filters,
      metrics: operations.map((operation) => ({
        column: metricColumn.name,
        operation,
        alias: buildMetricAlias(metricColumn.name, operation)
      })),
      response_type: "text",
      explanation: "Summarize the selected metric."
    };
  }

  return null;
}

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(value: string) {
  return normalizeText(value)
    .split(" ")
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

function buildColumnDescriptors(columns: SchemaColumnProfile[]): ColumnDescriptor[] {
  return columns.map((column) => ({
    name: column.name,
    normalized: normalizeText(column.name),
    tokens: tokenize(column.name),
    inferredType: column.inferredType
  }));
}

function pickPreferredColumn(columns: ColumnDescriptor[], hints: string[]) {
  return columns.find((column) => hints.some((hint) => column.normalized.includes(hint))) ?? columns[0] ?? null;
}

function countOverlap(left: string[], right: string[]) {
  const rightSet = new Set(right);
  return left.filter((token) => rightSet.has(token)).length;
}

function matchColumnFromPhrase(phrase: string, columns: ColumnDescriptor[]) {
  const normalizedPhrase = normalizeText(phrase);
  const phraseTokens = tokenize(normalizedPhrase);

  if (!normalizedPhrase || !phraseTokens.length) {
    return null;
  }

  const scored = columns
    .map((column) => {
      const overlap = countOverlap(phraseTokens, column.tokens);
      const exactMatch = normalizedPhrase === column.normalized;
      const phraseContained =
        normalizedPhrase.includes(column.normalized) || column.normalized.includes(normalizedPhrase);
      const score =
        (exactMatch ? 100 : 0) +
        (phraseContained ? 25 : 0) +
        (overlap === phraseTokens.length ? 20 : 0) +
        (overlap === column.tokens.length ? 12 : 0) +
        overlap * 5;

      return {
        column,
        overlap,
        score,
        exactMatch
      };
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score);

  const best = scored[0];
  if (!best) {
    return null;
  }

  if (best.exactMatch) {
    return best.column;
  }

  if (phraseTokens.length >= 2) {
    return best.overlap >= phraseTokens.length ? best.column : null;
  }

  const singleTokenMatches = columns.filter((column) => column.tokens.includes(phraseTokens[0]));
  if (singleTokenMatches.length === 1) {
    return singleTokenMatches[0];
  }

  return best.score >= 25 ? best.column : null;
}

function findMentionedColumn(question: string, columns: ColumnDescriptor[]) {
  const normalizedQuestion = normalizeText(question);
  const questionTokens = tokenize(normalizedQuestion);
  const scored = columns
    .map((column) => {
      const exactMention = normalizedQuestion.includes(column.normalized);
      const overlap = countOverlap(questionTokens, column.tokens);
      const score = (exactMention ? 50 : 0) + (overlap === column.tokens.length ? 12 : 0) + overlap * 4;
      return {
        column,
        overlap,
        score,
        exactMention
      };
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score);

  const best = scored[0];
  if (!best) {
    return null;
  }

  if (best.exactMention || best.overlap === best.column.tokens.length) {
    return best.column;
  }

  return null;
}

function inferSingleTokenDimension(question: string, columns: ColumnDescriptor[]) {
  const match = question.match(/\bwhich\s+([a-z0-9_ ]+?)\s+(?:performed best|sold best|ranked best)\b/i);
  if (!match?.[1]) {
    return null;
  }

  return matchColumnFromPhrase(match[1], columns);
}

function inferTimeBucket(question: string): StructuredQueryPlan["time_bucket"] | undefined {
  if (question.includes("per day") || question.includes("daily")) {
    return "day";
  }

  if (question.includes("per week") || question.includes("weekly")) {
    return "week";
  }

  if (question.includes("per quarter") || question.includes("quarterly")) {
    return "quarter";
  }

  if (question.includes("per year") || question.includes("yearly") || question.includes("annually")) {
    return "year";
  }

  if (question.includes("per month") || question.includes("monthly") || question.includes("over time")) {
    return "month";
  }

  return undefined;
}

function extractMetricPhrase(question: string) {
  const patterns = [
    /\btop\s+\d+\s+.+?\s+by\s+([a-z0-9_ ]+)/i,
    /\btop\s+.+?\s+by\s+([a-z0-9_ ]+)/i,
    /\bcompare\s+([a-z0-9_ ]+?)\s+(?:across|by)\b/i,
    /\b(?:total|sum|average|mean|max|min|median)\s+([a-z0-9_ ]+?)(?:\s+by|\s+for|\s+per|\s+across|\s+over\s+time|$)/i,
    /\b(?:maximum|minimum)\s+([a-z0-9_ ]+?)(?:\?|$)/i,
    /\b(?:most|least|highest|lowest)\s+([a-z0-9_ ]+?)(?:\?|$)/i,
    /\bhow\s+has\s+([a-z0-9_ ]+?)\s+changed\s+over\s+time\b/i,
    /\b(?:trend|trend of|trend for)\s+([a-z0-9_ ]+)\b/i
  ];

  for (const pattern of patterns) {
    const match = question.match(pattern);
    if (match?.[1]) {
      return match[1].trim();
    }
  }

  return null;
}

function extractDimensionPhrase(question: string) {
  const patterns = [
    /\btop\s+\d+\s+([a-z0-9_ ]+?)\s+by\b/i,
    /\btop\s+([a-z0-9_ ]+?)\s+by\b/i,
    /\bwhich\s+([a-z0-9_ ]+?)\s+performed\s+best\b/i,
    /\bwhich\s+([a-z0-9_ ]+?)\s+has\s+the\s+(?:highest|lowest|most|least)\b/i,
    /\bwhich\s+([a-z0-9_ ]+?)\s+get\s+(?:maximum|minimum|max|min|highest|lowest)\b/i,
    /\bwhich\s+([a-z0-9_ ]+?)\s+contributes?\s+the\s+(?:most|least)\b/i,
    /\bcompare\s+[a-z0-9_ ]+?\s+across\s+([a-z0-9_ ]+)\b/i,
    /\bcompare\s+[a-z0-9_ ]+?\s+by\s+([a-z0-9_ ]+)\b/i,
    /\b([a-z0-9_ ]+?)\s+by\s+[a-z0-9_ ]+\b/i,
    /\bgroup(?:ed)?\s+by\s+([a-z0-9_ ]+)\b/i
  ];

  for (const pattern of patterns) {
    const match = question.match(pattern);
    if (match?.[1]) {
      return match[1].trim();
    }
  }

  return null;
}

function inferSummaryOperation(question: string): AggregateOperation {
  if (question.includes("median")) {
    return "median";
  }

  if (question.includes("minimum") || question.includes("min ")) {
    return "min";
  }

  if (question.includes("maximum") || question.includes("max ")) {
    return "max";
  }

  if (question.includes("average") || question.includes("mean")) {
    return "mean";
  }

  if (question.includes("count") || question.includes("how many") || question.includes("number of")) {
    return "count";
  }

  return "sum";
}

function inferSummaryOperations(question: string): AggregateOperation[] {
  const operations: AggregateOperation[] = [];

  if (question.includes("total") || question.includes("sum")) {
    operations.push("sum");
  }

  if (question.includes("average") || question.includes("mean")) {
    operations.push("mean");
  }

  if (question.includes("median")) {
    operations.push("median");
  }

  if (question.includes("minimum") || question.includes("min ")) {
    operations.push("min");
  }

  if (question.includes("maximum") || question.includes("max ")) {
    operations.push("max");
  }

  if (question.includes("count") || question.includes("how many") || question.includes("number of")) {
    operations.push("count");
  }

  return operations.length ? Array.from(new Set(operations)) : ["sum"];
}

function buildMetricAlias(columnName: string, operation: AggregateOperation) {
  const prefixMap: Record<AggregateOperation, string> = {
    sum: "total",
    mean: "average",
    count: "count",
    min: "min",
    max: "max",
    median: "median"
  };

  return `${prefixMap[operation]}_${columnName}`;
}

function inferRankingDirection(question: string): "asc" | "desc" {
  if (question.includes("lowest") || question.includes("least")) {
    return "asc";
  }

  return "desc";
}

function isTrendQuestion(question: string) {
  return (
    question.includes("over time") ||
    question.includes("trend") ||
    question.includes("per month") ||
    question.includes("per week") ||
    question.includes("per quarter") ||
    question.includes("per year") ||
    question.includes("monthly") ||
    question.includes("weekly") ||
    question.includes("quarterly") ||
    question.includes("yearly")
  );
}

function isRankingQuestion(question: string) {
  return (
    /\btop\b/.test(question) ||
    question.includes("performed best") ||
    question.includes("maximum") ||
    question.includes("minimum") ||
    question.includes("highest") ||
    question.includes("lowest") ||
    question.includes("contributes the most") ||
    question.includes("contributes the least") ||
    question.includes("best")
  );
}

function isComparisonQuestion(question: string) {
  return (
    question.includes("compare") ||
    question.includes("across") ||
    /\b[a-z0-9_ ]+\s+by\s+[a-z0-9_ ]+\b/.test(question) ||
    question.includes("group by") ||
    question.includes("grouped by") ||
    question.includes("breakdown by")
  );
}

function isCountQuestion(question: string) {
  return (
    question.includes("how many") ||
    question.includes("count") ||
    question.includes("number of rows") ||
    question.includes("number of records")
  );
}

function isSummaryQuestion(question: string) {
  return (
    question.includes("total") ||
    question.includes("sum") ||
    question.includes("average") ||
    question.includes("mean") ||
    question.includes("minimum") ||
    question.includes("maximum") ||
    question.includes("median") ||
    question.includes("summary")
  );
}

function isFilteredTableQuestion(question: string, hasFilters: boolean) {
  return (
    hasFilters &&
    (question.includes("show") ||
      question.includes("list") ||
      question.includes("rows") ||
      question.includes("records") ||
      question.includes("data") ||
      question.includes("details"))
  );
}

function containsUnsupportedIntent(question: string) {
  return (
    question.includes("outlier") ||
    question.includes("correlation") ||
    question.includes("distribution") ||
    question.includes("histogram") ||
    question.includes("forecast") ||
    question.includes("predict")
  );
}

function extractSampleValueFilters(
  normalizedQuestion: string,
  sampleRows: Record<string, unknown>[],
  columns: ColumnDescriptor[]
) {
  const nonNumericColumns = new Set(
    columns.filter((column) => column.inferredType !== "numeric").map((column) => column.name)
  );
  const candidates = new Map<string, { column: string; value: string }[]>();

  for (const row of sampleRows.slice(0, 12)) {
    for (const [column, rawValue] of Object.entries(row)) {
      if (!nonNumericColumns.has(column) || typeof rawValue !== "string") {
        continue;
      }

      const normalizedValue = normalizeText(rawValue);
      if (!normalizedValue || normalizedValue.length < 3) {
        continue;
      }

      const existing = candidates.get(normalizedValue) ?? [];
      if (!existing.some((item) => item.column === column && item.value === rawValue)) {
        existing.push({ column, value: rawValue });
      }
      candidates.set(normalizedValue, existing);
    }
  }

  return Array.from(candidates.entries())
    .sort((left, right) => right[0].length - left[0].length)
    .flatMap(([normalizedValue, matches]) => {
      if (!normalizedQuestion.includes(normalizedValue) || matches.length !== 1) {
        return [];
      }

      return [
        {
          column: matches[0].column,
          operator: "equals" as const,
          value: matches[0].value
        }
      ];
    })
    .slice(0, 3);
}
