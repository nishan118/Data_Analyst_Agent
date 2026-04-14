import fs from "node:fs/promises";
import { Prisma } from "@prisma/client";
import { prisma } from "../db/prisma";
import { env } from "../config/env";
import { deleteDatasetArtifacts, deleteSheetArtifacts } from "./fileStorageService";
import {
  ChatMessage,
  DatasetStatus,
  DashboardPayload,
  DatasetFileRecord,
  DatasetMeta,
  DatasetRecord,
  KPI,
  Insight,
  SchemaProfile,
  SheetMeta,
  SheetRecord,
  TableResult
} from "../types";

type DatasetWithRelations = Awaited<ReturnType<typeof fetchDatasetWithRelations>>;
type ArtifactDataset = {
  id: string;
  name: string;
  files: Array<{
    storagePath: string;
  }>;
  sheets: Array<{
    name: string;
    status: SheetMeta["status"];
    cleanedPath: string | null;
  }>;
};

function fromJson<T>(value: Prisma.JsonValue | null) {
  return value as unknown as T;
}

function toJson(value: unknown) {
  return value as Prisma.InputJsonValue;
}

function deriveDatasetStatus(
  sheets: Array<{
    status: SheetMeta["status"];
  }>
): DatasetStatus {
  if (sheets.some((sheet) => sheet.status === "ready")) {
    return "ready";
  }

  if (sheets.some((sheet) => sheet.status === "pending" || sheet.status === "processing")) {
    return "processing";
  }

  return "error";
}

async function pathExists(targetPath?: string | null) {
  if (!targetPath) {
    return false;
  }

  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function hasAvailableArtifacts(dataset: ArtifactDataset) {
  if (!env.ephemeralStorageMode) {
    return true;
  }

  const readySheets = dataset.sheets.filter((sheet) => sheet.status === "ready");

  if (readySheets.length > 0) {
    for (const sheet of readySheets) {
      if (!(await pathExists(sheet.cleanedPath))) {
        return false;
      }
    }

    return true;
  }

  return pathExists(dataset.files[0]?.storagePath);
}

function createEphemeralDatasetUnavailableError(datasetId: string) {
  const error = new Error(
    `Dataset "${datasetId}" is no longer available because temporary storage was reset. Please upload it again.`
  ) as Error & {
    statusCode: number;
  };
  error.statusCode = 404;
  return error;
}

async function deleteDatasetMetadata(datasetId: string) {
  try {
    await prisma.dataset.delete({
      where: { id: datasetId }
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "P2025"
    ) {
      return;
    }

    throw error;
  }
}

async function pruneUnavailableDatasetsFromRecords(datasets: ArtifactDataset[]) {
  if (!env.ephemeralStorageMode || datasets.length === 0) {
    return [] as string[];
  }

  const staleDatasetIds: string[] = [];

  for (const dataset of datasets) {
    if (!(await hasAvailableArtifacts(dataset))) {
      staleDatasetIds.push(dataset.id);
    }
  }

  if (staleDatasetIds.length === 0) {
    return staleDatasetIds;
  }

  await prisma.dataset.deleteMany({
    where: {
      id: {
        in: staleDatasetIds
      }
    }
  });

  console.warn(
    `Pruned ${staleDatasetIds.length} stale dataset(s) because ephemeral storage mode is enabled.`
  );

  return staleDatasetIds;
}

async function fetchDatasetWithRelations(datasetId: string) {
  const dataset = await prisma.dataset.findUnique({
    where: { id: datasetId },
    include: {
      files: {
        orderBy: { createdAt: "asc" }
      },
      sheets: {
        orderBy: { createdAt: "asc" },
        include: {
          dashboard: true,
          chatSessions: {
            include: {
              messages: {
                orderBy: { createdAt: "asc" }
              }
            }
          }
        }
      }
    }
  });

  if (!dataset) {
    const error = new Error(`Dataset "${datasetId}" was not found.`) as Error & {
      statusCode: number;
    };
    error.statusCode = 404;
    throw error;
  }

  if (
    env.ephemeralStorageMode &&
    !(await hasAvailableArtifacts({
      id: dataset.id,
      name: dataset.name,
      files: dataset.files.map((file) => ({
        storagePath: file.storagePath
      })),
      sheets: dataset.sheets.map((sheet) => ({
        name: sheet.name,
        status: sheet.status,
        cleanedPath: sheet.cleanedPath
      }))
    }))
  ) {
    await deleteDatasetMetadata(datasetId);
    throw createEphemeralDatasetUnavailableError(datasetId);
  }

  return dataset;
}

function mapSheetMeta(sheet: DatasetWithRelations["sheets"][number]): SheetMeta {
  return {
    name: sheet.name,
    key: sheet.key,
    status: sheet.status,
    rowCount: sheet.rowCount,
    columnCount: sheet.columnCount,
    message: sheet.message ?? undefined
  };
}

function mapSheetRecord(sheet: DatasetWithRelations["sheets"][number]): SheetRecord {
  return {
    name: sheet.name,
    key: sheet.key,
    status: sheet.status,
    cleanedPath: sheet.cleanedPath ?? undefined,
    rowCount: sheet.rowCount,
    columnCount: sheet.columnCount,
    message: sheet.message ?? undefined,
    sampleRows: fromJson<SheetRecord["sampleRows"]>(sheet.sampleRows),
    cleaningReport: fromJson<SheetRecord["cleaningReport"]>(sheet.cleaningReport),
    schemaProfile: fromJson<SheetRecord["schemaProfile"]>(sheet.schemaProfile)
  };
}

function mapDashboard(
  sheet: DatasetWithRelations["sheets"][number]
): Omit<DashboardPayload, "dataset"> | undefined {
  if (!sheet.dashboard) {
    return undefined;
  }

  return {
    activeSheet: mapSheetMeta(sheet),
    kpis: fromJson<KPI[]>(sheet.dashboard.kpis),
    charts: fromJson<DashboardPayload["charts"]>(sheet.dashboard.charts),
    insights: fromJson<Insight[]>(sheet.dashboard.insights),
    suggestedQuestions: fromJson<string[]>(sheet.dashboard.suggestedQuestions),
    cleaningReport: fromJson<DashboardPayload["cleaningReport"]>(sheet.dashboard.cleaningReport),
    schemaProfile: fromJson<SchemaProfile>(sheet.dashboard.schemaProfile)
  };
}

function mapChatHistory(
  sheet: DatasetWithRelations["sheets"][number]
): ChatMessage[] {
  const session = sheet.chatSessions[0];
  if (!session) {
    return [];
  }

  return session.messages.map((message) => ({
    role: message.role,
    sheet: sheet.name,
    content: message.content,
    createdAt: message.createdAt.toISOString(),
    answerType: message.answerType ?? undefined,
    table: message.tableData ? fromJson<ChatMessage["table"]>(message.tableData) : undefined,
    chart: message.chartData ? fromJson<ChatMessage["chart"]>(message.chartData) : undefined,
    executedPlan: message.executedPlan
      ? fromJson<ChatMessage["executedPlan"]>(message.executedPlan)
      : undefined
  }));
}

function buildDatasetMeta(dataset: DatasetWithRelations): DatasetMeta {
  const sheets = dataset.sheets.map(mapSheetMeta);
  const activeSheetName =
    dataset.activeSheet ||
    sheets.find((sheet) => sheet.status === "ready")?.name ||
    sheets[0]?.name ||
    "";
  const activeSheet = sheets.find((sheet) => sheet.name === activeSheetName);

  return {
    id: dataset.id,
    name: dataset.name,
    fileType: dataset.fileType,
    sheets,
    activeSheet: activeSheetName,
    sheetCount: sheets.length,
    rowCount: activeSheet?.rowCount || dataset.rowCount || 0,
    columnCount: activeSheet?.columnCount || dataset.columnCount || 0,
    status: dataset.status,
    createdAt: dataset.createdAt.toISOString()
  };
}

function buildDatasetRecord(dataset: DatasetWithRelations): DatasetRecord {
  const sheetsByName = Object.fromEntries(
    dataset.sheets.map((sheet) => [sheet.name, mapSheetRecord(sheet)])
  );

  const dashboardsBySheet = Object.fromEntries(
    dataset.sheets
      .map((sheet) => [sheet.name, mapDashboard(sheet)] as const)
      .filter((entry): entry is [string, Omit<DashboardPayload, "dataset">] => Boolean(entry[1]))
  );

  const chatHistoryBySheet = Object.fromEntries(
    dataset.sheets
      .map((sheet) => [sheet.name, mapChatHistory(sheet)] as const)
      .filter((entry) => entry[1].length > 0)
  );

  return {
    id: dataset.id,
    originalName: dataset.name,
    filePath: dataset.files[0]?.storagePath || "",
    fileType: dataset.fileType,
    meta: buildDatasetMeta(dataset),
    sheets: sheetsByName,
    dashboards: dashboardsBySheet,
    chatHistory: chatHistoryBySheet,
    createdAt: dataset.createdAt.toISOString(),
    updatedAt: dataset.updatedAt.toISOString()
  };
}

export async function createDatasetRecord(input: {
  record: DatasetRecord;
  file: DatasetFileRecord;
}) {
  const { record, file } = input;

  await prisma.dataset.create({
    data: {
      id: record.id,
      name: record.originalName,
      fileType: record.fileType,
      status: record.meta.status,
      activeSheet: record.meta.activeSheet || null,
      rowCount: record.meta.rowCount,
      columnCount: record.meta.columnCount,
      files: {
        create: {
          originalFilename: file.originalFilename,
          mimeType: file.mimeType || null,
          sizeBytes: file.sizeBytes,
          storagePath: file.storagePath
        }
      },
      sheets: {
        create: Object.values(record.sheets).map((sheet) => ({
          name: sheet.name,
          key: sheet.key,
          status: sheet.status,
          rowCount: sheet.rowCount,
          columnCount: sheet.columnCount,
          message: sheet.message || null,
          cleanedPath: sheet.cleanedPath || null,
          sampleRows: toJson(sheet.sampleRows),
          cleaningReport: toJson(sheet.cleaningReport),
          schemaProfile: toJson(sheet.schemaProfile)
        }))
      }
    }
  });

  return getDatasetRecord(record.id);
}

export async function getDatasetRecord(datasetId: string) {
  const dataset = await fetchDatasetWithRelations(datasetId);
  return buildDatasetRecord(dataset);
}

export async function getDatasetMeta(datasetId: string) {
  const dataset = await fetchDatasetWithRelations(datasetId);
  return buildDatasetMeta(dataset);
}

export async function listDatasetMetas(limit = 20) {
  const datasets = await prisma.dataset.findMany({
    take: limit,
    orderBy: { createdAt: "desc" },
    include: {
      files: {
        orderBy: { createdAt: "asc" },
        select: {
          storagePath: true
        }
      },
      sheets: {
        orderBy: { createdAt: "asc" }
      }
    }
  });

  const staleDatasetIds = new Set(
    await pruneUnavailableDatasetsFromRecords(
      datasets.map((dataset) => ({
        id: dataset.id,
        name: dataset.name,
        files: dataset.files,
        sheets: dataset.sheets.map((sheet) => ({
          name: sheet.name,
          status: sheet.status,
          cleanedPath: sheet.cleanedPath
        }))
      }))
    )
  );

  return datasets.filter((dataset) => !staleDatasetIds.has(dataset.id)).map((dataset) => {
    const sheets = dataset.sheets.map((sheet) => ({
      name: sheet.name,
      key: sheet.key,
      status: sheet.status,
      rowCount: sheet.rowCount,
      columnCount: sheet.columnCount,
      message: sheet.message ?? undefined
    }));
    const activeSheet = sheets.find((sheet) => sheet.name === dataset.activeSheet);

    return {
      id: dataset.id,
      name: dataset.name,
      fileType: dataset.fileType,
      sheets,
      activeSheet: dataset.activeSheet || sheets[0]?.name || "",
      sheetCount: sheets.length,
      rowCount: activeSheet?.rowCount || dataset.rowCount || 0,
      columnCount: activeSheet?.columnCount || dataset.columnCount || 0,
      status: dataset.status,
      createdAt: dataset.createdAt.toISOString()
    } as DatasetMeta;
  });
}

export async function updateDatasetActiveSheet(datasetId: string, sheetName: string) {
  const sheet = await prisma.datasetSheet.findFirst({
    where: {
      datasetId,
      name: sheetName
    }
  });

  if (!sheet) {
    const error = new Error(`Sheet "${sheetName}" was not found for dataset ${datasetId}.`) as Error & {
      statusCode: number;
    };
    error.statusCode = 404;
    throw error;
  }

  await prisma.dataset.update({
    where: { id: datasetId },
    data: {
      activeSheet: sheet.name,
      rowCount: sheet.rowCount,
      columnCount: sheet.columnCount,
      status: "ready"
    }
  });
}

export async function saveDashboardArtifacts(
  datasetId: string,
  sheetName: string,
  payload: Omit<DashboardPayload, "dataset">
) {
  const sheet = await prisma.datasetSheet.findFirst({
    where: {
      datasetId,
      name: sheetName
    }
  });

  if (!sheet) {
    const error = new Error(`Sheet "${sheetName}" was not found for dataset ${datasetId}.`) as Error & {
      statusCode: number;
    };
    error.statusCode = 404;
    throw error;
  }

  await prisma.dashboardArtifact.upsert({
    where: {
      sheetId: sheet.id
    },
    update: {
      kpis: toJson(payload.kpis),
      charts: toJson(payload.charts),
      insights: toJson(payload.insights),
      suggestedQuestions: toJson(payload.suggestedQuestions),
      cleaningReport: toJson(payload.cleaningReport),
      schemaProfile: toJson(payload.schemaProfile)
    },
    create: {
      datasetId,
      sheetId: sheet.id,
      kpis: toJson(payload.kpis),
      charts: toJson(payload.charts),
      insights: toJson(payload.insights),
      suggestedQuestions: toJson(payload.suggestedQuestions),
      cleaningReport: toJson(payload.cleaningReport),
      schemaProfile: toJson(payload.schemaProfile)
    }
  });
}

export async function saveChatExchange(input: {
  datasetId: string;
  sheetName: string;
  userMessage: string;
  assistantMessage: string;
  answerType: "text" | "table" | "chart" | "mixed";
  table?: TableResult;
  chart?: DashboardPayload["charts"][number] | null;
  executedPlan?: ChatMessage["executedPlan"];
}) {
  const { datasetId, sheetName, userMessage, assistantMessage, answerType, table, chart, executedPlan } = input;

  const sheet = await prisma.datasetSheet.findFirst({
    where: {
      datasetId,
      name: sheetName
    }
  });

  if (!sheet) {
    const error = new Error(`Sheet "${sheetName}" was not found for dataset ${datasetId}.`) as Error & {
      statusCode: number;
    };
    error.statusCode = 404;
    throw error;
  }

  const session = await prisma.chatSession.upsert({
    where: {
      datasetId_sheetId: {
        datasetId,
        sheetId: sheet.id
      }
    },
    update: {},
    create: {
      datasetId,
      sheetId: sheet.id
    }
  });

  await prisma.chatMessage.createMany({
    data: [
      {
        chatSessionId: session.id,
        role: "user",
        content: userMessage
      },
      {
        chatSessionId: session.id,
        role: "assistant",
        content: assistantMessage,
        answerType,
        tableData: table ? toJson(table) : undefined,
        chartData: chart ? toJson(chart) : undefined,
        executedPlan: executedPlan ? toJson(executedPlan) : undefined
      }
    ]
  });

  await updateDatasetActiveSheet(datasetId, sheetName);
  return getChatHistory(datasetId, sheetName);
}

export async function getChatHistory(datasetId: string, sheetName: string) {
  const sheet = await prisma.datasetSheet.findFirst({
    where: {
      datasetId,
      name: sheetName
    },
    include: {
      chatSessions: {
        include: {
          messages: {
            orderBy: { createdAt: "asc" }
          }
        }
      }
    }
  });

  if (!sheet) {
    const error = new Error(`Sheet "${sheetName}" was not found for dataset ${datasetId}.`) as Error & {
      statusCode: number;
    };
    error.statusCode = 404;
    throw error;
  }

  return mapChatHistory(sheet as DatasetWithRelations["sheets"][number]);
}

export async function deleteDatasetSheet(datasetId: string, sheetKey: string) {
  const result = await prisma.$transaction(async (transaction) => {
    const dataset = await transaction.dataset.findUnique({
      where: { id: datasetId },
      include: {
        sheets: {
          orderBy: { createdAt: "asc" }
        }
      }
    });

    if (!dataset) {
      const error = new Error(`Dataset "${datasetId}" was not found.`) as Error & {
        statusCode: number;
      };
      error.statusCode = 404;
      throw error;
    }

    const sheetToDelete = dataset.sheets.find((sheet) => sheet.key === sheetKey);

    if (!sheetToDelete) {
      const error = new Error(
        `Sheet "${sheetKey}" was not found for dataset ${datasetId}.`
      ) as Error & {
        statusCode: number;
      };
      error.statusCode = 404;
      throw error;
    }

    await transaction.datasetSheet.delete({
      where: { id: sheetToDelete.id }
    });

    const remainingSheets = await transaction.datasetSheet.findMany({
      where: { datasetId },
      orderBy: { createdAt: "asc" }
    });

    if (remainingSheets.length === 0) {
      await transaction.dataset.delete({
        where: { id: datasetId }
      });

      return {
        datasetDeleted: true,
        deletedSheet: {
          key: sheetToDelete.key,
          name: sheetToDelete.name
        },
        cleanedPathForCleanup: sheetToDelete.cleanedPath ?? undefined
      };
    }

    const nextActiveSheetName =
      dataset.activeSheet &&
      dataset.activeSheet !== sheetToDelete.name &&
      remainingSheets.some((sheet) => sheet.name === dataset.activeSheet)
        ? dataset.activeSheet
        : remainingSheets.find((sheet) => sheet.status === "ready")?.name || remainingSheets[0].name;

    const nextActiveSheet =
      remainingSheets.find((sheet) => sheet.name === nextActiveSheetName) || remainingSheets[0];

    await transaction.dataset.update({
      where: { id: datasetId },
      data: {
        activeSheet: nextActiveSheet.name,
        rowCount: nextActiveSheet.rowCount,
        columnCount: nextActiveSheet.columnCount,
        status: deriveDatasetStatus(remainingSheets)
      }
    });

    return {
      datasetDeleted: false,
      deletedSheet: {
        key: sheetToDelete.key,
        name: sheetToDelete.name
      },
      cleanedPathForCleanup: sheetToDelete.cleanedPath ?? undefined
    };
  });

  try {
    if (result.datasetDeleted) {
      await deleteDatasetArtifacts(datasetId);
    } else {
      await deleteSheetArtifacts(result.cleanedPathForCleanup);
    }
  } catch (cleanupError) {
    console.warn("Failed to clean up sheet artifacts after deletion.", cleanupError);
  }

  if (result.datasetDeleted) {
    return {
      datasetDeleted: true,
      deletedSheet: result.deletedSheet
    };
  }

  return {
    datasetDeleted: false,
    deletedSheet: result.deletedSheet,
    dataset: await getDatasetMeta(datasetId)
  };
}

export async function deleteDataset(datasetId: string) {
  const deletedDataset = await prisma.$transaction(async (transaction) => {
    const dataset = await transaction.dataset.findUnique({
      where: { id: datasetId }
    });

    if (!dataset) {
      const error = new Error(`Dataset "${datasetId}" was not found.`) as Error & {
        statusCode: number;
      };
      error.statusCode = 404;
      throw error;
    }

    await transaction.dataset.delete({
      where: { id: datasetId }
    });

    return {
      id: dataset.id,
      name: dataset.name
    };
  });

  try {
    await deleteDatasetArtifacts(datasetId);
  } catch (cleanupError) {
    console.warn("Failed to clean up dataset artifacts after dataset deletion.", cleanupError);
  }

  return {
    datasetDeleted: true,
    deletedDataset
  };
}

export async function pruneUnavailableDatasets() {
  if (!env.ephemeralStorageMode) {
    return 0;
  }

  const datasets = await prisma.dataset.findMany({
    select: {
      id: true,
      name: true,
      files: {
        orderBy: { createdAt: "asc" },
        select: {
          storagePath: true
        }
      },
      sheets: {
        select: {
          name: true,
          status: true,
          cleanedPath: true
        }
      }
    }
  });

  const staleDatasetIds = await pruneUnavailableDatasetsFromRecords(datasets);
  return staleDatasetIds.length;
}
