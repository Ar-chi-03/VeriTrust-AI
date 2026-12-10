"""Provenance service (Member 3). Run:  uvicorn main:app --reload --port 8001
Interactive docs:  http://localhost:8001/docs
"""
import os
import shutil
import tempfile

import cv2
from fastapi import FastAPI, File, HTTPException, UploadFile

import config
from analyzer import analyze_image
from checks.ai_detector import _load
_load()   # load the detector once at startup, so the first request is fast

app = FastAPI(title="VeriTrustAI - Provenance Service")

VIDEO_EXTS = {".mp4", ".mov", ".webm", ".avi", ".mkv"}


def analyze_video(video_path: str, max_frames: int = 6) -> dict:
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise ValueError("Unable to open video stream.")

    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    fps = float(cap.get(cv2.CAP_PROP_FPS) or 24.0)
    duration_sec = round(total_frames / fps, 2) if fps > 0 else 0.0

    indices = (
        [int(i * (total_frames - 1) / max(1, min(max_frames, total_frames) - 1))
         for i in range(min(max_frames, total_frames))]
        if total_frames > 0 else [0]
    )

    frame_results = []
    temp_frames = []
    try:
        for idx in sorted(set(indices)):
            cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
            ok, frame = cap.read()
            if not ok or frame is None:
                continue
            ftmp = tempfile.NamedTemporaryFile(delete=False, suffix=".jpg")
            ftmp.close()
            temp_frames.append(ftmp.name)
            cv2.imwrite(ftmp.name, frame)
            res = analyze_image(ftmp.name, include_ela=False)
            ts = round(idx / fps, 2) if fps > 0 else 0.0
            frame_results.append((idx, ts, res))
    finally:
        cap.release()
        for p in temp_frames:
            if os.path.exists(p):
                os.unlink(p)

    if not frame_results:
        raise ValueError("No readable video frames extracted.")

    rank = {"pass": 0, "flag": 1, "block": 2}
    worst_idx, worst_ts, worst = max(
        frame_results,
        key=lambda item: (rank.get(item[2]["status"], 0), item[2]["risk_score"])
    )

    findings = list(worst.get("findings", []))
    findings.insert(0, {
        "code": "VIDEO_KEYFRAME_ANALYSIS",
        "severity": "high" if worst["status"] == "block" else ("medium" if worst["status"] == "flag" else "low"),
        "message": f"Sampled {len(frame_results)} keyframes over {duration_sec}s; peak risk {worst['risk_score']}/100 at {worst_ts}s (frame {worst_idx}).",
        "evidence": {"frames_sampled": len(frame_results), "duration_sec": duration_sec, "peak_timestamp_sec": worst_ts}
    })

    details = worst.get("details", {})
    details["media_type"] = "video"
    details["frames_sampled"] = len(frame_results)
    details["duration_sec"] = duration_sec

    return {
        "module": "provenance",
        "risk_score": worst["risk_score"],
        "status": worst["status"],
        "confidence": worst["confidence"],
        "findings": findings,
        "details": details,
    }


@app.get("/health")
def health():
    return {"service": "provenance", "status": "ok", "detector_model": config.MODEL_NAME}


@app.post("/analyze/provenance")
async def analyze_provenance(file: UploadFile = File(...), include_ela: bool = True):
    suffix = os.path.splitext(file.filename or "")[1].lower() or ".img"
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=suffix)
    try:
        with tmp:
            shutil.copyfileobj(file.file, tmp)
        try:
            if suffix in VIDEO_EXTS or (file.content_type or "").startswith("video/"):
                return analyze_video(tmp.name)
            return analyze_image(tmp.name, include_ela=include_ela)
        except Exception as e:
            raise HTTPException(status_code=422, detail=f"Could not analyze media file: {e}")
    finally:
        if os.path.exists(tmp.name):
            os.unlink(tmp.name)
