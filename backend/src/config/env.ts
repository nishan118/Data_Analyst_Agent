import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

const candidateEnvFiles = [
  path.resolve(process.cwd(), ".env"),
  path.resolve(process.cwd(), "..", ".env"),
  path.resolve(__dirname, "..", "..", ".env")
];

for (const candidate of candidateEnvFiles) {
  if (fs.existsSync(candidate)) {
    dotenv.config({ path: candidate });
    break;
  }
}

export const backendRoot = path.resolve(__dirname, "..", "..");
export const storageRoot = process.env.STORAGE_ROOT
  ? path.resolve(process.env.STORAGE_ROOT)
  : path.join(backendRoot, "storage");
export const uploadsRoot = process.env.UPLOADS_ROOT
  ? path.resolve(process.env.UPLOADS_ROOT)
  : path.join(storageRoot, "uploads");
export const datasetsRoot = process.env.DATASETS_ROOT
  ? path.resolve(process.env.DATASETS_ROOT)
  : path.join(storageRoot, "datasets");

const configuredFrontendOrigins = (process.env.FRONTEND_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const renderExternalUrl = (process.env.RENDER_EXTERNAL_URL || "").trim();
const renderExternalHostname = (process.env.RENDER_EXTERNAL_HOSTNAME || "").trim();
const renderExternalOrigin = renderExternalUrl || (
  renderExternalHostname ? `https://${renderExternalHostname}` : ""
);

const defaultFrontendOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  renderExternalOrigin
];

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  databaseUrl: process.env.DATABASE_URL || "",
  port: Number(process.env.BACKEND_PORT || 4000),
  pythonServiceUrl: process.env.PYTHON_SERVICE_URL || "http://127.0.0.1:8000",
  ephemeralStorageMode:
    process.env.EPHEMERAL_STORAGE_MODE === "true" ||
    process.env.RENDER_FREE_DEMO === "true",
  frontendOrigins: Array.from(
    new Set([...defaultFrontendOrigins, ...configuredFrontendOrigins])
  ),
  geminiApiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "",
  geminiModel: process.env.GEMINI_MODEL || "gemini-2.5-flash"
};
