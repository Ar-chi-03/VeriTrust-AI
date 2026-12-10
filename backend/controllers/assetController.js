
import { prisma } from "../prismaClient.js";
import crypto from "crypto";
import fs from "fs";
import path from "path";

export const getAllAssets = async (req, res) => {
  try {
    const { status, type } = req.query;

    const validStatuses = ["GO", "FLAG", "BLOCK"];

    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status. Use GO, FLAG, or BLOCK."
      });
    }

    const validTypes = ["image", "audio", "video"];

    if (type && !validTypes.includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid type. Use image, audio, or video."
      });
    }

    const where = {};

    if (status) {
      where.status = status;
    }

    if (type) {
      where.type = type;
    }

    const assets = await prisma.asset.findMany({
      where,
      orderBy: {
        createdAt: "desc"
      }
    });

    return res.status(200).json({
      success: true,
      count: assets.length,
      assets
    });

  } catch (error) {
    console.error("Error retrieving assets:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error while retrieving assets."
    });
  }
};

export const createAsset = async (req, res) => {
  try {
    const { filename, type } = req.body;

    if (!filename || !type) {
      return res.status(400).json({
        success: false,
        message: "Filename and type are required."
      });
    }

    const validTypes = ["image", "audio", "video"];

    if (!validTypes.includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid type. Use image, audio, or video."
      });
    }
    
    const asset = await prisma.asset.create({
      data: {
        filename,
        type
      }
    });

    return res.status(201).json({
      success: true,
      message: "Asset created successfully.",
      asset
    });

  } catch (error) {
    console.error("Error creating asset:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error while creating asset."
    });
  }
};

export const getAssetById = async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid asset ID."
      });
    }

    const asset = await prisma.asset.findUnique({
      where: { id }
    });

    if (!asset) {
      return res.status(404).json({
        success: false,
        message: "Asset not found."
      });
    }

    return res.status(200).json({
      success: true,
      asset
    });

  } catch (error) {
    console.error("Error retrieving asset:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error."
    });
  }
};


export const uploadAsset = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload an image."
      });
    }

    // Read the uploaded file
    const fileBuffer = fs.readFileSync(req.file.path);

    // Calculate SHA-256 hash
    const sha256 = crypto
      .createHash("sha256")
      .update(fileBuffer)
      .digest("hex");

    // Save file information in PostgreSQL
    const asset = await prisma.asset.create({
      data: {
        filename: req.file.originalname,
        type: req.file.mimetype.startsWith("video/") ? "video" : req.file.mimetype.startsWith("audio/") ? "audio" : "image",
        filePath: req.file.path,
        mimeType: req.file.mimetype,
        size: req.file.size,
        sha256: sha256
      }
    });

    return res.status(201).json({
      success: true,
      message: `${req.file.mimetype.startsWith("video/") ? "Video" : req.file.mimetype.startsWith("audio/") ? "Audio" : "Image"} uploaded successfully.`,
      asset
    });

  } catch (error) {
    console.error("Image upload error:", error);

    // Remove uploaded file if database operation fails
    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    return res.status(500).json({
      success: false,
      message: "Image upload failed."
    });
  }
};


export const reviewAsset = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { decision, notes } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: "Invalid asset ID." });
    }

    if (!["GO", "BLOCK"].includes(String(decision).toUpperCase())) {
      return res.status(400).json({ success: false, message: "Human review decision must be GO or BLOCK." });
    }

    const finalDecision = String(decision).toUpperCase();

    const asset = await prisma.asset.findUnique({ where: { id } });
    if (!asset) {
      return res.status(404).json({ success: false, message: "Asset not found." });
    }

    const updated = await prisma.asset.update({
      where: { id },
      data: { status: finalDecision }
    });

    const certSecret = process.env.CERT_SECRET || "veritrust-ai-techgium-2026-hmac-key";
    const signature = finalDecision === "GO"
      ? crypto
          .createHmac("sha256", certSecret)
          .update(`${updated.id}:${updated.sha256 || ""}:${finalDecision}`)
          .digest("hex")
      : null;

    return res.status(200).json({
      success: true,
      decision: finalDecision,
      asset: updated,
      certificateSignature: signature,
      auditNote: notes
        ? `Human reviewer (${finalDecision}): ${notes}`
        : `Human reviewer approved final decision: ${finalDecision}`
    });
  } catch (error) {
    console.error("Human review error:", error);
    return res.status(500).json({ success: false, message: "Failed to record human review." });
  }
};