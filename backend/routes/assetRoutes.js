import express from "express";
import {
  getAllAssets,
  createAsset,
  getAssetById,
  uploadAsset
} from "../controllers/assetController.js";
import { verifyAsset } from "../controllers/verificationController.js";
import upload from "../middleware/upload.js";

const router = express.Router();

router.get("/", getAllAssets);
router.post("/", createAsset);
router.post("/upload", upload.single("image"), uploadAsset);
router.post("/:id/verify", verifyAsset);
router.get("/:id", getAssetById);

export default router;