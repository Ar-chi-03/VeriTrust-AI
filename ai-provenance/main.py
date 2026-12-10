"""Provenance service (Member 3). Run:  uvicorn main:app --reload --port 8001
Interactive docs:  http://localhost:8001/docs
"""
import os
import shutil
import tempfile

from fastapi import FastAPI, File, HTTPException, UploadFile

import config
from analyzer import analyze_image
from checks.ai_detector import _load
_load()   # load the detector once at startup, so the first request is fast

app = FastAPI(title="VeriTrustAI - Provenance Service")


@app.get("/health")
def health():
    return {"service": "provenance", "status": "ok", "detector_model": config.MODEL_NAME}


@app.post("/analyze/provenance")
async def analyze_provenance(file: UploadFile = File(...), include_ela: bool = True):
    suffix = os.path.splitext(file.filename or "")[1] or ".img"
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=suffix)
    try:
        with tmp:
            shutil.copyfileobj(file.file, tmp)
        try:
            return analyze_image(tmp.name, include_ela=include_ela)
        except Exception as e:
            raise HTTPException(status_code=422, detail=f"Could not analyze file as an image: {e}")
    finally:
        os.unlink(tmp.name)
