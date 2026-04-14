import { NextFunction, Request, Response } from "express";
import { ensureDashboardForSheet, getDatasetMeta } from "../services/dashboardService";
import { runChatQuery } from "../services/chatService";
import {
  deleteDataset,
  deleteDatasetSheet,
  getChatHistory,
  listDatasetMetas
} from "../services/datasetStore";

export async function listDatasets(_req: Request, res: Response, next: NextFunction) {
  try {
    const result = await listDatasetMetas();
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function getDataset(req: Request, res: Response, next: NextFunction) {
  try {
    const datasetId = String(req.params.id);
    const result = await getDatasetMeta(datasetId);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function getDashboard(req: Request, res: Response, next: NextFunction) {
  try {
    const datasetId = String(req.params.id);
    const sheet = typeof req.query.sheet === "string" ? req.query.sheet : undefined;
    const refresh = req.query.refresh === "true";
    const result = await ensureDashboardForSheet(datasetId, sheet, refresh);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function analyzeDataset(req: Request, res: Response, next: NextFunction) {
  try {
    const datasetId = String(req.params.id);
    const sheet = typeof req.body?.sheet === "string" ? req.body.sheet : undefined;
    const result = await ensureDashboardForSheet(datasetId, sheet);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function datasetChat(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.body?.message) {
      const error = new Error("Chat message is required.") as Error & {
        statusCode: number;
      };
      error.statusCode = 400;
      throw error;
    }

    const datasetId = String(req.params.id);
    const sheet = typeof req.body.sheet === "string" ? req.body.sheet : undefined;
    const result = await runChatQuery(datasetId, String(req.body.message), sheet);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function getDatasetChatHistory(req: Request, res: Response, next: NextFunction) {
  try {
    const datasetId = String(req.params.id);
    const sheet = typeof req.query.sheet === "string" ? req.query.sheet : undefined;

    if (!sheet) {
      const error = new Error("Sheet query parameter is required.") as Error & {
        statusCode: number;
      };
      error.statusCode = 400;
      throw error;
    }

    const history = await getChatHistory(datasetId, sheet);
    res.json({ history });
  } catch (error) {
    next(error);
  }
}

export async function removeDatasetSheet(req: Request, res: Response, next: NextFunction) {
  try {
    const datasetId = String(req.params.id);
    const sheetKey = String(req.params.sheetKey);
    const result = await deleteDatasetSheet(datasetId, sheetKey);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function removeDataset(req: Request, res: Response, next: NextFunction) {
  try {
    const datasetId = String(req.params.id);
    const result = await deleteDataset(datasetId);
    res.json(result);
  } catch (error) {
    next(error);
  }
}
