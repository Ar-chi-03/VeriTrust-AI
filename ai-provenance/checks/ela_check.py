"""Optional visual evidence: Error Level Analysis (ELA).

Idea: re-save the image as JPEG at a known quality and look at the difference.
Regions edited or pasted later often compress differently and show up brighter.
ELA is a simple forensic technique and can give false alarms, so we use it only
as VISUAL EVIDENCE for a human reviewer. It does not change the risk score.
"""
import base64
import io

import numpy as np
from PIL import Image, ImageChops


def ela_heatmap(img: Image.Image, quality: int = 90, max_side: int = 512) -> dict:
    rgb = img.convert("RGB")
    rgb.thumbnail((max_side, max_side))

    buf = io.BytesIO()
    rgb.save(buf, "JPEG", quality=quality)
    buf.seek(0)
    resaved = Image.open(buf).convert("RGB")

    diff = ImageChops.difference(rgb, resaved)
    arr = np.asarray(diff).astype("float32")
    peak = float(arr.max()) or 1.0
    scaled = np.clip(arr * (255.0 / peak), 0, 255).astype("uint8")

    out = io.BytesIO()
    Image.fromarray(scaled).save(out, "PNG")
    return {
        "mean_error": round(float(arr.mean()), 3),
        "max_error": round(peak, 1),
        "heatmap_png_base64": base64.b64encode(out.getvalue()).decode("ascii"),
    }
