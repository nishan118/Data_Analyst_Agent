import cors from "cors";
import express from "express";
import { env } from "./config/env";
import datasetRoutes from "./routes/datasetRoutes";
import uploadRoutes from "./routes/uploadRoutes";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.frontendOrigins.includes(origin)) {
          callback(null, true);
          return;
        }

        callback(new Error(`Origin ${origin} is not allowed by CORS.`));
      },
      credentials: true
    })
  );
  app.use(express.json({ limit: "5mb" }));

  app.get("/health", (_req, res) => {
    res.json({
      ok: true,
      service: "backend",
      storage: {
        mode: env.ephemeralStorageMode ? "ephemeral" : "persistent"
      },
      ai: {
        provider: "gemini",
        configured: Boolean(env.geminiApiKey),
        model: env.geminiModel
      }
    });
  });

  app.use("/api/uploads", uploadRoutes);
  app.use("/api/datasets", datasetRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
