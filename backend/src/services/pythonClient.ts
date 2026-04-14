import axios from "axios";
import { env } from "../config/env";
import {
  AnalysisResponse,
  ChartGenerationResponse,
  CleanDataResponse,
  QueryExecutionResponse,
  StructuredQueryPlan,
  SummaryResponse
} from "../types";

const client = axios.create({
  baseURL: env.pythonServiceUrl,
  timeout: 120000
});

export async function cleanData(input: {
  dataset_id: string;
  file_path: string;
  output_dir: string;
}) {
  const response = await client.post<CleanDataResponse>("/clean-data", input);
  return response.data;
}

export async function analyzeSheet(input: {
  dataset_id: string;
  cleaned_path: string;
  sheet_name: string;
}) {
  const response = await client.post<AnalysisResponse>("/analyze", input);
  return response.data;
}

export async function generateCharts(input: {
  dataset_id: string;
  cleaned_path: string;
  sheet_name: string;
}) {
  const response = await client.post<ChartGenerationResponse>("/generate-charts", input);
  return response.data;
}

export async function generateSummary(input: {
  dataset_id: string;
  cleaned_path: string;
  sheet_name: string;
}) {
  const response = await client.post<SummaryResponse>("/generate-summary", input);
  return response.data;
}

export async function queryData(input: {
  dataset_id: string;
  cleaned_path: string;
  sheet_name: string;
  plan: StructuredQueryPlan;
}) {
  const response = await client.post<QueryExecutionResponse>("/query-data", input);
  return response.data;
}
