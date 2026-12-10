
import fs from "fs";
import crypto from "crypto";
import { prisma } from "../prismaClient.js";

// DEMO ONLY: synthetic restricted-rights registry
const restrictedHashes = new Set([
  "24a95d4afc345bfaa35407542be896188e6166c1d895246ce0eb5e0ed2b34c99"
]);

// DEMO ONLY: synthetic trusted registry
// Add the SHA-256 hash of a test image here to demonstrate GO.
const trustedHashes = new Set([
  "c5259b31bdd14ee02837d3c0ed4742ef00f6cde00f8c5003a126d6107a626eaf"
]);

export const verifyAsset = async (req, res) => {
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

    if (!asset.filePath || !fs.existsSync(asset.filePath)) {
      await prisma.asset.update({
        where: { id },
        data: { status: "BLOCK" }
      });

      return res.json({
        success: true,
        assetId: id,
        decision: "BLOCK",
        evidence: ["Uploaded file is missing."]
      });
    }

    const fileBuffer = fs.readFileSync(asset.filePath);
    const currentHash = crypto
      .createHash("sha256")
      .update(fileBuffer)
      .digest("hex");

    if (asset.sha256 && currentHash !== asset.sha256) {
      await prisma.asset.update({
        where: { id },
        data: { status: "BLOCK" }
      });

      return res.json({
        success: true,
        assetId: id,
        decision: "BLOCK",
        sha256: currentHash,
        evidence: ["SHA-256 integrity check failed. File may have changed."]
      });
    }

    const evidence = [
      "File exists.",
      "SHA-256 integrity check passed."
    ];

    // Check synthetic restricted registry first.
    if (restrictedHashes.has(currentHash)) {
      evidence.push(
        "Hash matched a sample restricted-rights registry entry."
      );

      await prisma.asset.update({
        where: { id },
        data: { status: "BLOCK" }
      });

      return res.json({
        success: true,
        assetId: id,
        decision: "BLOCK",
        sha256: currentHash,
        evidence
      });
    }

    // Check synthetic trusted registry.
    if (trustedHashes.has(currentHash)) {
      evidence.push(
        "Hash matched a sample trusted registry entry (demo only)."
      );

      await prisma.asset.update({
        where: { id },
        data: { status: "GO" }
      });

      return res.json({
        success: true,
        assetId: id,
        decision: "GO",
        sha256: currentHash,
        evidence
      });
    }

    // Unknown provenance requires human review.
    evidence.push(
      "Provenance information has not yet been verified. Human review is recommended."
    );

    await prisma.asset.update({
      where: { id },
      data: { status: "FLAG" }
    });

    return res.json({
      success: true,
      assetId: id,
      decision: "FLAG",
      sha256: currentHash,
      evidence
    });

  } catch (error) {
    console.error("Verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Asset verification failed."
    });
  }
};
