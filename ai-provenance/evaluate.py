"""Measure how well the provenance module works. This produces the numbers for your jury slide.

Folder layout (put at least 15-20 images in each):
    test-images/real/   real photos
    test-images/ai/     AI-generated images

Run:  python evaluate.py
Outputs: results/results.csv and results/metrics.json, and a printed summary.

Two views are reported:
  * DETECTOR level: p_ai >= threshold counts as "AI". Measures the AI model itself.
  * GATE level: status flag/block counts as "positive". Measures the whole module.
Robustness: the same images are re-tested after JPEG compression, cropping,
resizing and metadata stripping.
"""
import argparse
import csv
import json
import os
import tempfile
import time

from PIL import Image

import config
from analyzer import analyze_image

EXTS = (".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif")


def metrics(rows, positive_key):
    tp = sum(1 for r in rows if r["label"] == "ai" and r[positive_key])
    fn = sum(1 for r in rows if r["label"] == "ai" and not r[positive_key])
    fp = sum(1 for r in rows if r["label"] == "real" and r[positive_key])
    tn = sum(1 for r in rows if r["label"] == "real" and not r[positive_key])
    total = tp + fn + fp + tn
    precision = tp / (tp + fp) if (tp + fp) else 0.0
    recall = tp / (tp + fn) if (tp + fn) else 0.0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) else 0.0
    return {
        "TP": tp, "FN": fn, "FP": fp, "TN": tn, "total": total,
        "accuracy": round((tp + tn) / total, 3) if total else 0.0,
        "precision": round(precision, 3), "recall": round(recall, 3), "f1": round(f1, 3),
        "false_positive_rate": round(fp / (fp + tn), 3) if (fp + tn) else 0.0,
    }


def make_variants(src_path, workdir):
    """Create attacked copies of an image to test robustness."""
    img = Image.open(src_path)
    img.load()
    rgb = img.convert("RGB")
    base = os.path.splitext(os.path.basename(src_path))[0]
    out = {}

    p = os.path.join(workdir, f"{base}_jpeg50.jpg")
    rgb.save(p, "JPEG", quality=50)
    out["jpeg_quality_50"] = p

    w, h = rgb.size
    p = os.path.join(workdir, f"{base}_crop80.png")
    rgb.crop((int(w * 0.1), int(h * 0.1), int(w * 0.9), int(h * 0.9))).save(p, "PNG")
    out["crop_80_percent"] = p

    p = os.path.join(workdir, f"{base}_half.png")
    rgb.resize((max(1, w // 2), max(1, h // 2))).save(p, "PNG")
    out["resize_50_percent"] = p

    p = os.path.join(workdir, f"{base}_stripped.png")
    clean = Image.new("RGB", rgb.size)
    clean.putdata(list(rgb.getdata()))
    clean.save(p, "PNG")           # pixels only: all metadata removed
    out["metadata_stripped"] = p
    return out


def collect(folder):
    items = []
    for label in ("real", "ai"):
        d = os.path.join(folder, label)
        if not os.path.isdir(d):
            continue
        for name in sorted(os.listdir(d)):
            if name.lower().endswith(EXTS):
                items.append((label, os.path.join(d, name)))
    return items


def run(path, threshold):
    t0 = time.time()
    res = analyze_image(path, include_ela=False)
    p_ai = res["details"]["ai_detector"].get("p_ai")
    return {
        "p_ai": p_ai,
        "status": res["status"],
        "risk": res["risk_score"],
        "pred_ai_detector": (p_ai is not None and p_ai >= threshold),
        "pred_positive_gate": res["status"] != "pass",
        "seconds": round(time.time() - t0, 2),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", default="test-images")
    ap.add_argument("--threshold", type=float, default=config.AI_POSSIBLE_THRESHOLD)
    args = ap.parse_args()

    items = collect(args.dir)
    if not items:
        raise SystemExit(f"No images found in {args.dir}/real and {args.dir}/ai")
    os.makedirs("results", exist_ok=True)

    rows = []
    for label, path in items:
        r = run(path, args.threshold)
        r.update({"label": label, "file": os.path.basename(path), "variant": "original"})
        rows.append(r)
        print(f"{label:5} {r['file'][:40]:40} p_ai={r['p_ai']} status={r['status']}")

    with tempfile.TemporaryDirectory() as tmp:
        for label, path in items:
            for variant, vpath in make_variants(path, tmp).items():
                r = run(vpath, args.threshold)
                r.update({"label": label, "file": os.path.basename(path), "variant": variant})
                rows.append(r)

    summary = {"model": config.MODEL_NAME, "threshold": args.threshold, "images": len(items)}
    originals = [r for r in rows if r["variant"] == "original"]
    summary["original_detector"] = metrics(originals, "pred_ai_detector")
    summary["original_gate"] = metrics(originals, "pred_positive_gate")
    summary["avg_seconds_per_image"] = round(sum(r["seconds"] for r in originals) / len(originals), 2)
    summary["robustness_detector"] = {}
    for variant in sorted({r["variant"] for r in rows} - {"original"}):
        subset = [r for r in rows if r["variant"] == variant]
        summary["robustness_detector"][variant] = metrics(subset, "pred_ai_detector")

    summary["robustness_gate"] = {}
    for variant in sorted({r["variant"] for r in rows} - {"original"}):
        subset = [r for r in rows if r["variant"] == variant]
        summary["robustness_gate"][variant] = metrics(subset, "pred_positive_gate")

    with open("results/results.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    with open("results/metrics.json", "w") as f:
        json.dump(summary, f, indent=2)

    print("\n=== SUMMARY ===")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
