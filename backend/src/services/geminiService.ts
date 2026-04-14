import axios from "axios";
import { buildInsightPrompt, buildQueryPlanPrompt, stripJsonEnvelope, basicFallbackPlan } from "../ai-agent/promptBuilder";
import { env } from "../config/env";
import {
  ChatMessage,
  Insight,
  SchemaProfile,
  StructuredQueryPlan
} from "../types";

const geminiClient = axios.create({
  baseURL: "https://generativelanguage.googleapis.com/v1beta",
  timeout: 60000
});

type JsonSchema = Record<string, unknown>;

type GeminiGenerateContentResponse = {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
  promptFeedback?: {
    blockReason?: string;
  };
};

type GeminiInsightResponse = {
  executiveSummary: string;
  insights: Array<{
    type?: string;
    text?: string;
  }>;
  suggestedQuestions: string[];
};

function describeGeminiError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    return status
      ? `HTTP ${status}: ${error.message}`
      : error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

const insightResponseSchema: JsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["executiveSummary", "insights", "suggestedQuestions"],
  properties: {
    executiveSummary: {
      type: "string",
      description: "One concise executive summary for the selected sheet."
    },
    insights: {
      type: "array",
      description: "Grounded dashboard observations based only on the supplied summary.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["type", "text"],
        properties: {
          type: {
            type: "string",
            enum: ["summary", "trend", "anomaly", "quality"],
            description: "The kind of observation being returned."
          },
          text: {
            type: "string",
            description: "A concise, evidence-based observation."
          }
        }
      }
    },
    suggestedQuestions: {
      type: "array",
      description: "Follow-up questions a user could ask about this sheet.",
      items: {
        type: "string"
      }
    }
  }
};

const queryPlanResponseSchema: JsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "intent",
    "dataset_id",
    "sheet",
    "filters",
    "group_by",
    "metrics",
    "sort",
    "limit",
    "response_type",
    "explanation"
  ],
  properties: {
    intent: {
      type: "string",
      enum: ["aggregation", "filter", "summary", "ranking", "trend"],
      description: "The safest plan family that matches the user question."
    },
    dataset_id: {
      type: "string",
      description: "The current dataset id."
    },
    sheet: {
      type: "string",
      description: "The current sheet name."
    },
    filters: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["column", "operator", "value"],
        properties: {
          column: {
            type: "string",
            description: "A valid schema column name."
          },
          operator: {
            type: "string",
            enum: ["equals", "contains", "gt", "gte", "lt", "lte"],
            description: "The filter operator."
          },
          value: {
            type: ["string", "number", "boolean"],
            description: "The filter value."
          }
        }
      }
    },
    group_by: {
      type: "array",
      items: {
        type: "string"
      }
    },
    metrics: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["column", "operation", "alias"],
        properties: {
          column: {
            type: "string",
            description: "A valid schema column or __rows__ for row counting."
          },
          operation: {
            type: "string",
            enum: ["sum", "mean", "count", "min", "max", "median"],
            description: "The aggregation to apply."
          },
          alias: {
            type: "string",
            description: "The output alias for the metric."
          }
        }
      }
    },
    sort: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["column", "direction"],
        properties: {
          column: {
            type: "string",
            description: "The column or metric alias to sort by."
          },
          direction: {
            type: "string",
            enum: ["asc", "desc"],
            description: "Sort direction."
          }
        }
      }
    },
    limit: {
      type: "integer",
      description: "The maximum rows or groups to return."
    },
    time_bucket: {
      type: "string",
      enum: ["day", "week", "month", "quarter", "year"],
      description: "Optional time grouping for trend questions."
    },
    response_type: {
      type: "string",
      enum: ["text", "table", "chart", "mixed"],
      description: "The preferred response rendering."
    },
    chart_type: {
      type: "string",
      enum: ["bar", "line", "scatter"],
      description: "Optional preferred chart type when chart output is requested."
    },
    explanation: {
      type: "string",
      description: "A short explanation of what the plan does."
    }
  }
};

async function generateStructuredJson<T>(input: {
  system: string;
  user: string;
  schema: JsonSchema;
  maxOutputTokens: number;
}) {
  if (!env.geminiApiKey) {
    throw new Error("Gemini API key is not configured.");
  }

  const response = await geminiClient.post<GeminiGenerateContentResponse>(
    `/models/${encodeURIComponent(env.geminiModel)}:generateContent`,
    {
      systemInstruction: {
        parts: [{ text: input.system }]
      },
      contents: [
        {
          role: "user",
          parts: [{ text: input.user }]
        }
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: input.maxOutputTokens,
        responseMimeType: "application/json",
        responseJsonSchema: input.schema
      }
    },
    {
      headers: {
        "x-goog-api-key": env.geminiApiKey,
        "Content-Type": "application/json"
      }
    }
  );

  return JSON.parse(stripJsonEnvelope(extractGeminiText(response.data))) as T;
}

function extractGeminiText(response: GeminiGenerateContentResponse) {
  const text = response.candidates
    ?.flatMap((candidate) => candidate.content?.parts ?? [])
    .map((part) => part.text ?? "")
    .join("")
    .trim();

  if (text) {
    return text;
  }

  if (response.promptFeedback?.blockReason) {
    throw new Error(`Gemini blocked the prompt with reason: ${response.promptFeedback.blockReason}.`);
  }

  throw new Error("Gemini returned no text content.");
}

export async function generateInsightsFromSummary(summary: Record<string, unknown>) {
  const prompt = buildInsightPrompt(summary);

  if (!env.geminiApiKey) {
    return fallbackInsights(summary);
  }

  try {
    const parsed = await generateStructuredJson<GeminiInsightResponse>({
      system: prompt.system,
      user: prompt.user,
      schema: insightResponseSchema,
      maxOutputTokens: 1024
    });

    return {
      executiveSummary: String(parsed.executiveSummary || "Dataset analysis is ready."),
      insights: Array.isArray(parsed.insights)
        ? parsed.insights.map((item: { type?: string; text?: string }, index: number) => ({
            id: `insight_${index + 1}`,
            type: (item.type as Insight["type"]) || "summary",
            text: String(item.text || "")
          }))
        : [],
      suggestedQuestions: Array.isArray(parsed.suggestedQuestions)
        ? parsed.suggestedQuestions.map((item: unknown) => String(item))
        : []
    };
  } catch (error) {
    console.warn(
      `Gemini insight generation failed for model ${env.geminiModel}; using fallback insights instead. ${describeGeminiError(error)}`
    );
    return fallbackInsights(summary);
  }
}

export async function generateQueryPlan(input: {
  datasetId: string;
  sheet: string;
  question: string;
  schema: SchemaProfile;
  sampleRows: Record<string, unknown>[];
  history: ChatMessage[];
}): Promise<StructuredQueryPlan | null> {
  const fallback = basicFallbackPlan({
    datasetId: input.datasetId,
    sheet: input.sheet,
    question: input.question,
    schema: input.schema,
    sampleRows: input.sampleRows
  });

  if (!env.geminiApiKey) {
    return fallback;
  }

  try {
    const prompt = buildQueryPlanPrompt(input);
    const parsed = await generateStructuredJson<StructuredQueryPlan>({
      system: prompt.system,
      user: prompt.user,
      schema: queryPlanResponseSchema,
      maxOutputTokens: 1536
    });

    return {
      ...fallback,
      ...parsed,
      dataset_id: input.datasetId,
      sheet: input.sheet
    };
  } catch (error) {
    console.warn(
      `Gemini query plan generation failed for model ${env.geminiModel}; using fallback plan instead. ${describeGeminiError(error)}`
    );
    return fallback;
  }
}

function fallbackInsights(summary: Record<string, unknown>) {
  const kpis = Array.isArray(summary.kpis) ? summary.kpis : [];
  const actions = Array.isArray(summary.cleaning_actions) ? summary.cleaning_actions : [];
  const suggestedQuestions = Array.isArray(summary.suggested_questions)
    ? summary.suggested_questions.map((item) => String(item))
    : [
        "What are the top performing categories?",
        "Show the monthly trend for the primary metric."
      ];

  const insightLines: Insight[] = [
    {
      id: "insight_1",
      type: "summary",
      text: `The dashboard is ready with ${kpis.length} KPI highlights and automated chart suggestions.`
    }
  ];

  if (actions.length) {
    insightLines.push({
      id: "insight_2",
      type: "quality",
      text: `Data preparation applied ${actions.length} cleaning actions before analysis.`
    });
  }

  const trendText = typeof summary.trend_summary === "string" ? summary.trend_summary : "";
  if (trendText) {
    insightLines.push({
      id: "insight_3",
      type: "trend",
      text: trendText
    });
  }

  return {
    executiveSummary: "Automated analysis completed successfully.",
    insights: insightLines,
    suggestedQuestions
  };
}
