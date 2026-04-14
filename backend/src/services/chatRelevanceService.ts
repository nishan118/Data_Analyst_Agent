import { SchemaProfile } from "../types";

const DATA_CONTEXT_KEYWORDS = [
  "dataset",
  "data",
  "sheet",
  "table",
  "column",
  "columns",
  "row",
  "rows",
  "record",
  "records",
  "field",
  "fields"
];

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "for",
  "from",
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
  "the",
  "this",
  "to",
  "what",
  "which",
  "with",
  "you",
  "your"
]);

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
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

function hasLetters(value: string) {
  return /[a-z]/i.test(value);
}

export function isQuestionRelevantToSheet(input: {
  question: string;
  sheetName: string;
  schema: SchemaProfile;
  sampleRows: Record<string, unknown>[];
}) {
  const normalizedQuestion = normalizeText(input.question);

  if (!normalizedQuestion) {
    return false;
  }

  if (DATA_CONTEXT_KEYWORDS.some((keyword) => normalizedQuestion.includes(keyword))) {
    return true;
  }

  const schemaPhrases = new Set<string>();

  for (const column of input.schema.columns) {
    const candidates = [column.name, column.normalizedName];
    for (const candidate of candidates) {
      const normalizedCandidate = normalizeText(candidate);
      if (normalizedCandidate) {
        schemaPhrases.add(normalizedCandidate);
      }
    }
  }

  const normalizedSheetName = normalizeText(input.sheetName);
  if (normalizedSheetName) {
    schemaPhrases.add(normalizedSheetName);
  }

  for (const phrase of schemaPhrases) {
    if (normalizedQuestion.includes(phrase)) {
      return true;
    }
  }

  const schemaTokens = new Set<string>();
  for (const phrase of schemaPhrases) {
    for (const token of tokenize(phrase)) {
      schemaTokens.add(token);
    }
  }

  const questionTokens = tokenize(normalizedQuestion);
  if (questionTokens.some((token) => schemaTokens.has(token))) {
    return true;
  }

  const sampleValuePhrases = new Set<string>();
  for (const row of input.sampleRows.slice(0, 8)) {
    for (const value of Object.values(row)) {
      if (typeof value !== "string") {
        continue;
      }

      const normalizedValue = normalizeText(value);
      if (!normalizedValue || !hasLetters(normalizedValue) || normalizedValue.length < 3) {
        continue;
      }

      sampleValuePhrases.add(normalizedValue);
    }
  }

  for (const phrase of sampleValuePhrases) {
    if (normalizedQuestion.includes(phrase)) {
      return true;
    }
  }

  return false;
}
