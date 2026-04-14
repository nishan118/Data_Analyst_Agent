import { SchemaProfile } from "../types";
import { formatLabel } from "./format";

type BuildQuestionSuggestionsInput = {
  suggestions?: string[];
  schemaProfile?: SchemaProfile | null;
};

function normalizeQuestion(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

function dedupeQuestions(values: string[]) {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of values) {
    const normalized = normalizeQuestion(value);
    const key = normalized.toLowerCase();

    if (!normalized || seen.has(key)) {
      continue;
    }

    seen.add(key);
    result.push(normalized);
  }

  return result;
}

export function buildQuestionSuggestions({
  suggestions = [],
  schemaProfile
}: BuildQuestionSuggestionsInput) {
  const primaryMetric = schemaProfile?.numericColumns?.[0];
  const secondaryMetric = schemaProfile?.numericColumns?.[1];
  const primaryCategory = schemaProfile?.categoricalColumns?.[0];
  const secondaryCategory = schemaProfile?.categoricalColumns?.[1];
  const primaryDate = schemaProfile?.dateColumns?.[0];

  const fallbackQuestions = [
    primaryCategory && primaryMetric
      ? `Top 5 ${formatLabel(primaryCategory).toLowerCase()} by ${formatLabel(primaryMetric).toLowerCase()}`
      : "",
    primaryMetric && primaryDate
      ? `Average ${formatLabel(primaryMetric).toLowerCase()} per month`
      : "",
    primaryCategory && primaryMetric
      ? `Which ${formatLabel(primaryCategory).toLowerCase()} performed best?`
      : "",
    primaryCategory && primaryMetric
      ? `Compare ${formatLabel(primaryMetric).toLowerCase()} across ${formatLabel(primaryCategory).toLowerCase()}`
      : "",
    primaryMetric
      ? `Are there outliers in ${formatLabel(primaryMetric).toLowerCase()}?`
      : "",
    primaryDate && primaryMetric
      ? `How has ${formatLabel(primaryMetric).toLowerCase()} changed over time?`
      : "",
    secondaryCategory && primaryMetric
      ? `Which ${formatLabel(secondaryCategory).toLowerCase()} contributes the most ${formatLabel(primaryMetric).toLowerCase()}?`
      : "",
    secondaryMetric && primaryCategory
      ? `Which ${formatLabel(primaryCategory).toLowerCase()} has the highest ${formatLabel(secondaryMetric).toLowerCase()}?`
      : "",
    primaryMetric
      ? `What is the total and average ${formatLabel(primaryMetric).toLowerCase()}?`
      : "",
    "Summarize the most important takeaways from this sheet."
  ].filter(Boolean);

  const merged = dedupeQuestions([...suggestions, ...fallbackQuestions]);
  return merged.slice(0, Math.max(5, Math.min(7, merged.length)));
}
