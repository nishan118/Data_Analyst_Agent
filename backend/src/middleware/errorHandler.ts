import { NextFunction, Request, Response } from "express";
import { env } from "../config/env";

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction) {
  const error = new Error("Route not found.") as Error & { statusCode: number };
  error.statusCode = 404;
  next(error);
}

export function errorHandler(
  error: Error & { statusCode?: number; response?: { data?: unknown; status?: number } },
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  const statusCode = error.statusCode || error.response?.status || 500;
  const details = error.response?.data;
  const upstreamMessage =
    details && typeof details === "object" && "detail" in details
      ? String((details as { detail?: unknown }).detail || "")
      : "";
  const message =
    statusCode >= 500
      ? "Internal server error."
      : upstreamMessage || error.message || "Something went wrong.";

  if (statusCode >= 500) {
    console.error(error);
  }

  res.status(statusCode).json({
    message,
    details: env.nodeEnv === "production" ? undefined : details
  });
}
