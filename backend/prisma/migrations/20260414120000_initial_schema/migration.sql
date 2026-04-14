-- CreateEnum
CREATE TYPE "DatasetFileType" AS ENUM ('csv', 'xlsx');

-- CreateEnum
CREATE TYPE "DatasetStatus" AS ENUM ('uploaded', 'processing', 'ready', 'error');

-- CreateEnum
CREATE TYPE "SheetStatus" AS ENUM ('pending', 'processing', 'ready', 'empty', 'unsupported', 'error');

-- CreateEnum
CREATE TYPE "ChatRole" AS ENUM ('user', 'assistant');

-- CreateEnum
CREATE TYPE "AnswerType" AS ENUM ('text', 'table', 'chart', 'mixed');

-- CreateTable
CREATE TABLE "Dataset" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "fileType" "DatasetFileType" NOT NULL,
    "status" "DatasetStatus" NOT NULL,
    "activeSheet" TEXT,
    "rowCount" INTEGER NOT NULL DEFAULT 0,
    "columnCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Dataset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DatasetFile" (
    "id" TEXT NOT NULL,
    "datasetId" TEXT NOT NULL,
    "originalFilename" TEXT NOT NULL,
    "mimeType" TEXT,
    "sizeBytes" INTEGER NOT NULL,
    "storagePath" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DatasetFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DatasetSheet" (
    "id" TEXT NOT NULL,
    "datasetId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "status" "SheetStatus" NOT NULL,
    "rowCount" INTEGER NOT NULL DEFAULT 0,
    "columnCount" INTEGER NOT NULL DEFAULT 0,
    "message" TEXT,
    "cleanedPath" TEXT,
    "sampleRows" JSONB NOT NULL,
    "cleaningReport" JSONB NOT NULL,
    "schemaProfile" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DatasetSheet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DashboardArtifact" (
    "id" TEXT NOT NULL,
    "datasetId" TEXT NOT NULL,
    "sheetId" TEXT NOT NULL,
    "kpis" JSONB NOT NULL,
    "charts" JSONB NOT NULL,
    "insights" JSONB NOT NULL,
    "suggestedQuestions" JSONB NOT NULL,
    "cleaningReport" JSONB NOT NULL,
    "schemaProfile" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DashboardArtifact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatSession" (
    "id" TEXT NOT NULL,
    "datasetId" TEXT NOT NULL,
    "sheetId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChatSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatMessage" (
    "id" TEXT NOT NULL,
    "chatSessionId" TEXT NOT NULL,
    "role" "ChatRole" NOT NULL,
    "content" TEXT NOT NULL,
    "answerType" "AnswerType",
    "tableData" JSONB,
    "chartData" JSONB,
    "executedPlan" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Dataset_createdAt_idx" ON "Dataset"("createdAt" DESC);

-- CreateIndex
CREATE INDEX "DatasetFile_datasetId_idx" ON "DatasetFile"("datasetId");

-- CreateIndex
CREATE UNIQUE INDEX "DatasetSheet_datasetId_name_key" ON "DatasetSheet"("datasetId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "DatasetSheet_datasetId_key_key" ON "DatasetSheet"("datasetId", "key");

-- CreateIndex
CREATE INDEX "DatasetSheet_datasetId_idx" ON "DatasetSheet"("datasetId");

-- CreateIndex
CREATE UNIQUE INDEX "DashboardArtifact_sheetId_key" ON "DashboardArtifact"("sheetId");

-- CreateIndex
CREATE INDEX "DashboardArtifact_datasetId_idx" ON "DashboardArtifact"("datasetId");

-- CreateIndex
CREATE UNIQUE INDEX "ChatSession_datasetId_sheetId_key" ON "ChatSession"("datasetId", "sheetId");

-- CreateIndex
CREATE INDEX "ChatSession_datasetId_idx" ON "ChatSession"("datasetId");

-- CreateIndex
CREATE INDEX "ChatMessage_chatSessionId_createdAt_idx" ON "ChatMessage"("chatSessionId", "createdAt");

-- AddForeignKey
ALTER TABLE "DatasetFile" ADD CONSTRAINT "DatasetFile_datasetId_fkey" FOREIGN KEY ("datasetId") REFERENCES "Dataset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DatasetSheet" ADD CONSTRAINT "DatasetSheet_datasetId_fkey" FOREIGN KEY ("datasetId") REFERENCES "Dataset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DashboardArtifact" ADD CONSTRAINT "DashboardArtifact_datasetId_fkey" FOREIGN KEY ("datasetId") REFERENCES "Dataset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DashboardArtifact" ADD CONSTRAINT "DashboardArtifact_sheetId_fkey" FOREIGN KEY ("sheetId") REFERENCES "DatasetSheet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatSession" ADD CONSTRAINT "ChatSession_datasetId_fkey" FOREIGN KEY ("datasetId") REFERENCES "Dataset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatSession" ADD CONSTRAINT "ChatSession_sheetId_fkey" FOREIGN KEY ("sheetId") REFERENCES "DatasetSheet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_chatSessionId_fkey" FOREIGN KEY ("chatSessionId") REFERENCES "ChatSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
