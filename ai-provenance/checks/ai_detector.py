"""Check 3: pretrained AI-generated-image detector (Hugging Face), scored over several views.

We do NOT train a model. We load a classifier that someone already trained on
real vs AI-generated images. It returns a probability, not proof.

Why several views? In our tests a single pass over the whole image was unreliable:
detector scores changed a lot with resolution and compression. So we score a few
versions of the same image (full, half size, centre crop, JPEG-50) and average them.
Every view is first normalised (shrunk to at most NORMALIZE_MAX_SIDE pixels and
re-encoded as JPEG) so phone photos and generator outputs are treated alike.
"""
import io
import re

from PIL import Image

import config

_pipe = None
_load_error = None

POSITIVE = re.compile(r"\b(ai|artificial|fake|generated|synthetic|sdxl|gan|diffusion)\b", re.I)
NEGATIVE = re.compile(r"\b(real|human|authentic|natural|genuine|photo|hum)\b", re.I)


def _load():
    global _pipe, _load_error
    if _pipe is not None or _load_error is not None:
        return
    try:
        from transformers import pipeline
        _pipe = pipeline("image-classification", model=config.MODEL_NAME)
    except Exception as e:  # missing libs, no internet on first run, bad model name...
        _load_error = str(e)


def _normalize(img: Image.Image) -> Image.Image:
    rgb = img.convert("RGB")
    if config.NORMALIZE_MAX_SIDE:
        rgb.thumbnail((config.NORMALIZE_MAX_SIDE, config.NORMALIZE_MAX_SIDE))
    if config.NORMALIZE_JPEG_QUALITY:
        buf = io.BytesIO()
        rgb.save(buf, "JPEG", quality=config.NORMALIZE_JPEG_QUALITY)
        buf.seek(0)
        rgb = Image.open(buf).convert("RGB")
    return rgb


def _views(img: Image.Image) -> dict:
    rgb = img.convert("RGB")
    views = {"full": rgb}
    if config.MULTI_VIEW:
        w, h = rgb.size
        views["half_size"] = rgb.resize((max(1, w // 2), max(1, h // 2)))
        views["center_crop_80"] = rgb.crop((int(w * 0.1), int(h * 0.1), int(w * 0.9), int(h * 0.9)))
        buf = io.BytesIO()
        rgb.save(buf, "JPEG", quality=50)
        buf.seek(0)
        views["jpeg_50"] = Image.open(buf).convert("RGB")
    return views


def _p_ai_from_labels(labels: dict):
    for label, score in labels.items():
        if POSITIVE.search(label):
            return score
    for label, score in labels.items():
        if NEGATIVE.search(label):
            return 1.0 - score
    return None


def detect_ai(img) -> dict:
    """Returns {"available": bool, "p_ai": float|None, "per_view": {...}, "labels": {...}, "model": str}"""
    _load()
    if _pipe is None:
        return {"available": False, "p_ai": None, "error": _load_error, "model": config.MODEL_NAME}

    per_view, first_labels = {}, None
    for name, view in _views(img).items():
        results = _pipe(_normalize(view))        # [{"label": "...", "score": 0.93}, ...]
        labels = {r["label"]: round(float(r["score"]), 4) for r in results}
        p = _p_ai_from_labels(labels)
        if p is None:
            return {"available": False, "p_ai": None, "labels": labels, "model": config.MODEL_NAME,
                    "error": "Could not map model labels to AI/real. Edit POSITIVE/NEGATIVE in ai_detector.py"}
        per_view[name] = round(p, 4)
        if first_labels is None:
            first_labels = labels

    p_ai = sum(per_view.values()) / len(per_view)
    return {"available": True, "p_ai": round(p_ai, 4), "per_view": per_view, "labels": first_labels,
            "model": config.MODEL_NAME,
            "method": f"mean over {len(per_view)} view(s)"}
