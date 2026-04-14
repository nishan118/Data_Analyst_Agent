import { createApp } from "./app";
import { env } from "./config/env";
import { prisma } from "./db/prisma";
import { ensureStorage } from "./services/fileStorageService";
import { pruneUnavailableDatasets } from "./services/datasetStore";

async function start() {
  if (!env.databaseUrl) {
    throw new Error("DATABASE_URL is required before starting the backend.");
  }

  await ensureStorage();
  await prisma.$connect();
  const prunedDatasets = await pruneUnavailableDatasets();
  const app = createApp();

  app.listen(env.port, () => {
    console.log(`Backend API listening on http://localhost:${env.port}`);
    console.log(
      env.geminiApiKey
        ? `Gemini is configured with model ${env.geminiModel}.`
        : "Gemini API key is not configured; heuristic fallback mode is active."
    );
    console.log(
      env.ephemeralStorageMode
        ? `Ephemeral storage mode is enabled; ${prunedDatasets} stale dataset(s) were pruned at startup.`
        : "Persistent storage mode is enabled."
    );
  });
}

start().catch((error) => {
  console.error("Failed to start backend", error);
  process.exit(1);
});
