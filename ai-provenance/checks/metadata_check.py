"""Check 1: file metadata (EXIF and image text chunks).

Why: real camera photos usually carry camera make/model and capture time.
AI tools often write nothing, or leave their own software name or prompt text.
Missing metadata is only a weak signal, because social apps also strip it.
"""
from PIL import Image, ExifTags
import config


def read_metadata(img: Image.Image) -> dict:
    exif = {}
    try:
        for tag_id, value in img.getexif().items():
            name = ExifTags.TAGS.get(tag_id, str(tag_id))
            exif[name] = str(value)[:200]
    except Exception:
        pass

    # PNG/other text chunks (Stable Diffusion UIs often store the prompt here)
    text_chunks = {}
    for key, value in (img.info or {}).items():
        if isinstance(value, (str, int, float)):
            text_chunks[str(key)] = str(value)[:300]

    searchable = " ".join(
        [exif.get("Software", ""), exif.get("Make", ""), exif.get("Model", "")]
        + list(text_chunks.keys())
        + list(text_chunks.values())
    ).lower()

    ai_hint = next((h for h in config.AI_SOFTWARE_HINTS if h in searchable), None)
    editor_hint = next((h for h in config.EDITOR_HINTS if h in searchable), None)
    has_prompt_chunk = any(k.lower() in ("parameters", "prompt", "workflow") for k in text_chunks)

    return {
        "has_exif": len(exif) > 0,
        "camera_make": exif.get("Make"),
        "camera_model": exif.get("Model"),
        "software": exif.get("Software"),
        "captured_at": exif.get("DateTimeOriginal") or exif.get("DateTime"),
        "ai_software_hint": ai_hint,
        "editor_hint": editor_hint,
        "has_prompt_chunk": has_prompt_chunk,
        "exif_field_count": len(exif),
    }
