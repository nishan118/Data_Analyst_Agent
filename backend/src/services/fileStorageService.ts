import fs from "node:fs/promises";
import path from "node:path";
import { v4 as uuid } from "uuid";
import { datasetsRoot, storageRoot, uploadsRoot } from "../config/env";

export function sanitizeName(value: string) {
  return value.replace(/[^a-zA-Z0-9._-]+/g, "_");
}

export function slugifySheetName(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "sheet";
}

export async function ensureStorage() {
  await fs.mkdir(storageRoot, { recursive: true });
  await fs.mkdir(uploadsRoot, { recursive: true });
  await fs.mkdir(datasetsRoot, { recursive: true });
}

export async function createDatasetUploadPath(datasetId: string, originalName: string) {
  const datasetDir = path.join(uploadsRoot, datasetId);
  await fs.mkdir(datasetDir, { recursive: true });
  const safeName = sanitizeName(originalName);

  return path.join(datasetDir, safeName);
}

export async function saveUploadedBuffer(datasetId: string, originalName: string, buffer: Buffer) {
  const filePath = await createDatasetUploadPath(datasetId, originalName);
  await fs.writeFile(filePath, buffer);
  return filePath;
}

export function createDatasetId() {
  return `ds_${uuid().slice(0, 8)}`;
}

export async function ensureDatasetWorkingDirs(datasetId: string) {
  const datasetDir = path.join(datasetsRoot, datasetId);
  const dashboardDir = path.join(datasetDir, "dashboards");
  await fs.mkdir(dashboardDir, { recursive: true });
  return {
    datasetDir,
    dashboardDir
  };
}

async function removePathIfPresent(targetPath: string) {
  await fs.rm(targetPath, { recursive: true, force: true });
}

export async function deleteSheetArtifacts(cleanedPath?: string) {
  if (!cleanedPath) {
    return;
  }

  await removePathIfPresent(cleanedPath);

  if (cleanedPath.toLowerCase().endsWith(".parquet")) {
    const metadataPath = cleanedPath.replace(/\.parquet$/i, ".meta.json");
    await removePathIfPresent(metadataPath);
  }
}

export async function deleteDatasetArtifacts(datasetId: string) {
  await Promise.all([
    removePathIfPresent(path.join(uploadsRoot, datasetId)),
    removePathIfPresent(path.join(datasetsRoot, datasetId))
  ]);
}
