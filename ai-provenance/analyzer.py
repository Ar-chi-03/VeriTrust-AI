"""Core provenance logic. No web framework here, so it can be tested and evaluated on its own.

analyze_image(path) returns the team's agreed result shape:
{ module, risk_score (0-100), status (pass|flag|block), confidence (0-1), findings[] }
plus an extra "details" object (additive: other modules ignore it).
"""
import hashlib
import time

from PIL import Image
try:
    from pillow_heif import register_heif_opener
    register_heif_opener()
except ImportError:
    pass

import config
from checks.metadata_check import read_metadata
from checks.c2pa_check import check_c2pa
from checks.ai_detector import detect_ai
from checks.ela_check import ela_heatmap


def _finding(code, severity, message, evidence=None):
    return {"code": code, "severity": severity, "message": message, "evidence": evidence or {}}


def _sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def analyze_image(path: str, include_ela: bool = True) -> dict:
    t0 = time.time()
    img = Image.open(path)
    img.load()

    findings, labels = [], []
    risk, status = 0, "pass"

    # ---- Check 1: metadata -------------------------------------------------
    meta = read_metadata(img)
    if meta["ai_software_hint"] or meta["has_prompt_chunk"]:
        findings.append(_finding(
            "AI_SOFTWARE_IN_METADATA", "medium",
            "Metadata names an AI generator or contains a generation prompt",
            {"software": meta["software"], "hint": meta["ai_software_hint"]}))
        risk = max(risk, config.RISK_AI_SOFTWARE_HINT)
        labels.append("AI-generated")
        status = "flag"
    elif not meta["has_exif"]:
        findings.append(_finding(
            "METADATA_MISSING", "low",
            "No EXIF metadata found; it may have been stripped or never existed"))
        risk += config.RISK_METADATA_MISSING
    if meta["editor_hint"]:
        findings.append(_finding(
            "EDITED_WITH_SOFTWARE", "low",
            f"Image was processed with editing software ({meta['editor_hint']})",
            {"software": meta["software"]}))
        risk += 5

    # ---- Check 2: C2PA -----------------------------------------------------
    c2pa = check_c2pa(path)
    c2pa_valid = False
    if not c2pa.get("checked"):
        findings.append(_finding("C2PA_NOT_CHECKED", "low",
                                 "C2PA tool unavailable, credentials were not checked",
                                 {"reason": c2pa.get("reason")}))
    elif not c2pa.get("present"):
        findings.append(_finding("C2PA_MISSING", "low",
                                 "No content credentials (C2PA) found in the file"))
        risk += config.RISK_C2PA_MISSING
    elif not c2pa.get("valid"):
        findings.append(_finding("C2PA_INVALID", "high",
                                 "Content credentials failed integrity validation (file changed after signing)",
                                 {"errors": c2pa.get("errors"), "issuer": c2pa.get("issuer")}))
        risk = max(risk, 95)
        status = "block"
    else:
        c2pa_valid = True
        if c2pa.get("trusted"):
            findings.append(_finding("C2PA_VALID", "low",
                                     "Valid content credentials found",
                                     {"issuer": c2pa.get("issuer"), "generator": c2pa.get("generator")}))
        else:
            findings.append(_finding("C2PA_UNTRUSTED_ISSUER", "low",
                                     "Credentials are intact, but the signer is not on this tool's trust list",
                                     {"issuer": c2pa.get("issuer"), "warnings": c2pa.get("warnings")}))
        gen = (c2pa.get("generator") or "").lower()
        if c2pa.get("ai_generated") or any(h in gen for h in config.AI_SOFTWARE_HINTS):
            findings.append(_finding("AI_DISCLOSED_BY_C2PA", "medium",
                                     "Content credentials declare this image as AI-generated",
                                     {"issuer": c2pa.get("issuer"), "generator": c2pa.get("generator")}))
            labels.append("AI-generated")
            risk = max(risk, 40)
            if status == "pass":
                status = "flag"

    # ---- Check 3: AI detector ----------------------------------------------
    det = detect_ai(img)
    p_ai = det.get("p_ai")
    if not det["available"]:
        findings.append(_finding("DETECTOR_UNAVAILABLE", "medium",
                                 "AI detector did not run; provenance check is incomplete",
                                 {"error": str(det.get("error"))[:300]}))
        if status == "pass":
            status = "flag"
    else:
        risk = max(risk, int(p_ai * 100))
        if p_ai >= config.AI_LIKELY_THRESHOLD:
            findings.append(_finding("AI_LIKELY", "high",
                                     f"Detector estimates {p_ai:.0%} probability of AI generation",
                                     {"p_ai": p_ai, "model": det["model"]}))
            labels.append("AI-generated")
            if status != "block":
                status = "flag"
        elif p_ai >= config.AI_POSSIBLE_THRESHOLD:
            findings.append(_finding("AI_POSSIBLE", "medium",
                                     f"Detector estimates {p_ai:.0%} probability of AI generation",
                                     {"p_ai": p_ai, "model": det["model"]}))
            if status == "pass":
                status = "flag"

    # Several weak signals together should still get a human look
        risk = min(int(risk), 100)
    if status == "pass" and risk >= int(config.AI_POSSIBLE_THRESHOLD * 100):
        status = "flag"

    # ---- Confidence: how sure are we about this verdict? --------------------
    if c2pa.get("checked") and c2pa.get("present") and not c2pa_valid:
        confidence = 0.95
    elif det["available"]:
        confidence = abs(p_ai - 0.5) * 2
        if c2pa_valid:
            confidence = max(confidence, 0.9)
    else:
        confidence = 0.3

    details = {
        "sha256": _sha256(path),
        "image_size": list(img.size),
        "format": img.format,
        "metadata": meta,
        "c2pa": c2pa,
        "ai_detector": det,
        "required_labels": sorted(set(labels)),
        "processing_ms": None,
    }
    if include_ela:
        try:
            details["ela"] = ela_heatmap(img)
        except Exception as e:
            details["ela"] = {"error": str(e)}
    details["processing_ms"] = int((time.time() - t0) * 1000)

    return {
        "module": "provenance",
        "risk_score": risk,
        "status": status,
        "confidence": round(float(confidence), 2),
        "findings": findings,
        "details": details,
    }
