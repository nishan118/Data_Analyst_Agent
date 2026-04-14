import { Router } from "express";
import {
  analyzeDataset,
  datasetChat,
  getDatasetChatHistory,
  getDashboard,
  getDataset,
  listDatasets,
  removeDataset,
  removeDatasetSheet
} from "../controllers/datasetController";

const router = Router();

router.get("/", listDatasets);
router.delete("/:id", removeDataset);
router.get("/:id", getDataset);
router.post("/:id/analyze", analyzeDataset);
router.get("/:id/dashboard", getDashboard);
router.post("/:id/chat", datasetChat);
router.get("/:id/chat/history", getDatasetChatHistory);
router.delete("/:id/sheets/:sheetKey", removeDatasetSheet);

export default router;
