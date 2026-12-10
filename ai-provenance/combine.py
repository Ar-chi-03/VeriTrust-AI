"""Offline experiment: does averaging the detector score over several "views" of each image help?

Uses an existing results.csv from evaluate.py (no model needed, runs in seconds).
Each image was scored as 'original' and as attacked copies (crop, resize, jpeg). We average
the detector probability over the chosen views and sweep the threshold, like tune.py.

Run:  python combine.py results_organika_norm\results.csv
Optional: --views original crop_80_percent resize_50_percent jpeg_quality_50
CAUTION: this is tuned on the same few images, so treat it as a lead, not a result.
"""
import argparse
import csv
from collections import defaultdict

DEFAULT_VIEWS = ["original", "crop_80_percent", "resize_50_percent", "jpeg_quality_50"]


def load(path):
    scores = defaultdict(dict)   # (label, file) -> {variant: p_ai}
    with open(path, newline="") as f:
        for r in csv.DictReader(f):
            if r["p_ai"] in ("", "None"):
                continue
            scores[(r["label"], r["file"])][r["variant"]] = float(r["p_ai"])
    return scores


def sweep(items, title):
    n_ai = sum(1 for l, _ in items if l == "ai")
    n_real = len(items) - n_ai
    print(f"\n{title}  (ai={n_ai}, real={n_real})")
    print("thr    TP  FN  FP  TN  precision recall  FPR    F1")
    best = None
    for i in range(10, 100, 5):
        t = i / 100
        tp = sum(1 for l, p in items if l == "ai" and p >= t)
        fp = sum(1 for l, p in items if l == "real" and p >= t)
        fn, tn = n_ai - tp, n_real - fp
        prec = tp / (tp + fp) if tp + fp else 0.0
        rec = tp / n_ai if n_ai else 0.0
        fpr = fp / n_real if n_real else 0.0
        f1 = 2 * prec * rec / (prec + rec) if prec + rec else 0.0
        print(f"{t:.2f}  {tp:3d} {fn:3d} {fp:3d} {tn:3d}   {prec:6.3f}  {rec:6.3f} {fpr:6.3f} {f1:6.3f}")
        if fpr <= 0.10 and (best is None or f1 > best[1]):
            best = (t, f1, rec, fpr)
    if best:
        print(f"Best with FPR <= 0.10: thr {best[0]:.2f}  F1 {best[1]:.3f}  recall {best[2]:.3f}  FPR {best[3]:.3f}")
    else:
        print("No threshold keeps FPR <= 0.10")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv_path")
    ap.add_argument("--views", nargs="+", default=DEFAULT_VIEWS)
    args = ap.parse_args()

    scores = load(args.csv_path)
    single, mean_items, max_items = [], [], []
    for (label, _), by_var in scores.items():
        if not all(v in by_var for v in args.views):
            continue
        vals = [by_var[v] for v in args.views]
        single.append((label, by_var["original"]))
        mean_items.append((label, sum(vals) / len(vals)))
        max_items.append((label, max(vals)))
    print("views:", ", ".join(args.views))
    sweep(single, "BASELINE: original image only")
    sweep(mean_items, "MEAN over views")
    sweep(max_items, "MAX over views (more sensitive, more false alarms)")


if __name__ == "__main__":
    main()
