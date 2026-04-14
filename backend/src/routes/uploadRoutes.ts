import { Router } from "express";
import multer from "multer";
import { uploadDataset } from "../controllers/uploadController";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024
  }
});

router.post("/", upload.single("file"), uploadDataset);

export default router;
