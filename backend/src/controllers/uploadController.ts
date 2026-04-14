import { Request, Response, NextFunction } from "express";
import { ingestUpload } from "../services/ingestionService";

export async function uploadDataset(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) {
      const error = new Error("A CSV or Excel file is required.") as Error & {
        statusCode: number;
      };
      error.statusCode = 400;
      throw error;
    }

    const result = await ingestUpload(req.file);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}
