import { apiClient } from "./client";
import {
  ChatAnswer,
  DashboardPayload,
  DatasetMeta,
  DeleteDatasetResponse,
  DeleteSheetResponse,
  PersistedChatMessage
} from "../types";

export async function uploadDataset(
  file: File,
  onProgress?: (progress: number) => void
) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await apiClient.post<{ datasetId: string; status: string }>(
    "/uploads",
    formData,
    {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress(progressEvent) {
        if (!onProgress || !progressEvent.total) {
          return;
        }
        onProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100));
      }
    }
  );

  return response.data;
}

export async function fetchDataset(datasetId: string) {
  const response = await apiClient.get<DatasetMeta>(`/datasets/${datasetId}`);
  return response.data;
}

export async function fetchDatasets() {
  const response = await apiClient.get<DatasetMeta[]>("/datasets");
  return response.data;
}

export async function fetchDashboard(datasetId: string, sheet?: string, refresh?: boolean) {
  const response = await apiClient.get<DashboardPayload>(`/datasets/${datasetId}/dashboard`, {
    params:
      sheet || refresh
        ? {
            ...(sheet ? { sheet } : {}),
            ...(refresh ? { refresh: "true" } : {})
          }
        : undefined
  });
  return response.data;
}

export async function sendChatMessage(datasetId: string, payload: { message: string; sheet?: string }) {
  const response = await apiClient.post<
    ChatAnswer & {
      history?: PersistedChatMessage[];
    }
  >(`/datasets/${datasetId}/chat`, payload);
  return response.data;
}

export async function fetchChatHistory(datasetId: string, sheet: string) {
  const response = await apiClient.get<{ history: PersistedChatMessage[] }>(
    `/datasets/${datasetId}/chat/history`,
    {
      params: { sheet }
    }
  );
  return response.data;
}

export async function deleteSheet(datasetId: string, sheetKey: string) {
  const response = await apiClient.delete<DeleteSheetResponse>(
    `/datasets/${datasetId}/sheets/${encodeURIComponent(sheetKey)}`
  );
  return response.data;
}

export async function deleteDataset(datasetId: string) {
  const response = await apiClient.delete<DeleteDatasetResponse>(`/datasets/${datasetId}`);
  return response.data;
}
