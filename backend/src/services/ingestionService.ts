import path from "node:path";
import { DatasetRecord, SheetRecord } from "../types";
import { cleanData } from "./pythonClient";
import { createDatasetId, ensureDatasetWorkingDirs, ensureStorage, saveUploadedBuffer } from "./fileStorageService";
import { createDatasetRecord } from "./datasetStore";
import { ensureDashboardForSheet } from "./dashboardService";

type UploadFile = Express.Multer.File;

function inferFileType(originalName: string) {
  const extension = path.extname(originalName).toLowerCase();

  if (extension === ".xlsx" || extension === ".xls") {
    return "xlsx" as const;
  }

  if (extension === ".csv") {
    return "csv" as const;
  }

  const error = new Error("Only CSV and Excel files are supported.") as Error & {
    statusCode: number;
  };
  error.statusCode = 400;
  throw error;
}

export async function ingestUpload(file: UploadFile) {
  await ensureStorage();

  const datasetId = createDatasetId();
  const fileType = inferFileType(file.originalname);
  const filePath = await saveUploadedBuffer(datasetId, file.originalname, file.buffer);
  const { datasetDir } = await ensureDatasetWorkingDirs(datasetId);

  const cleaned = await cleanData({
    dataset_id: datasetId,
    file_path: filePath,
    output_dir: datasetDir
  });

  const sheets: Record<string, SheetRecord> = {};
  for (const sheet of cleaned.sheets) {
    sheets[sheet.name] = {
      name: sheet.name,
      key: sheet.key,
      status: sheet.status,
      cleanedPath: sheet.cleaned_path,
      rowCount: sheet.row_count,
      columnCount: sheet.column_count,
      message: sheet.message,
      sampleRows: sheet.sample_rows,
      cleaningReport: sheet.cleaning_report,
      schemaProfile: sheet.schema_profile
    };
  }

  const activeSheet = cleaned.default_sheet || cleaned.sheets[0]?.name || "";
  const activeSheetRecord = sheets[activeSheet];
  const createdAt = new Date().toISOString();

  const record: DatasetRecord = {
    id: datasetId,
    originalName: file.originalname,
    filePath,
    fileType,
    meta: {
      id: datasetId,
      name: file.originalname,
      fileType,
      sheets: cleaned.sheets.map((sheet) => ({
        name: sheet.name,
        key: sheet.key,
        status: sheet.status,
        rowCount: sheet.row_count,
        columnCount: sheet.column_count,
        message: sheet.message
      })),
      activeSheet,
      sheetCount: cleaned.sheets.length,
      rowCount: activeSheetRecord?.rowCount || 0,
      columnCount: activeSheetRecord?.columnCount || 0,
      status: cleaned.sheets.some((sheet) => sheet.status === "ready") ? "ready" : "error",
      createdAt
    },
    sheets,
    dashboards: {},
    chatHistory: {},
    createdAt,
    updatedAt: createdAt
  };

  await createDatasetRecord({
    record,
    file: {
      originalFilename: file.originalname,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      storagePath: filePath
    }
  });

  if (activeSheetRecord?.status === "ready") {
    await ensureDashboardForSheet(datasetId, activeSheet);
  }

  return {
    datasetId,
    status: record.meta.status
  };
}
