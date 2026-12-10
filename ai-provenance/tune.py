"""Sweep the detector threshold using a results.csv written by evaluate.py.

Run:  python tune.py results\results.csv
Uses only ORIGINAL images by default. Add --all to include the attacked variants.
Shows precision / recall / false-positive rate for each threshold, so you can pick
one on evidence. Caution: picking a threshold on the same images you report on is
optimistic, so say "tuned on our small test set" in the presentation.
"""
import argparse
import csv


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv_path")
    ap.add_argument("--all", action="store_true", help="include attacked variants")
    ap.add_argument("--max-fpr", type=float, default=0.10)
    args = ap.parse_args()

    rows = []
    with open(args.csv_path, newline="") as f:
        for r in csv.DictReader(f):
            if not args.all and r["variant"] != "original":
                continue
            if r["p_ai"] in ("", "None"):
                continue
            rows.append((r["label"], float(r["p_ai"])))

    n_ai = sum(1 for l, _ in rows if l == "ai")
    n_real = sum(1 for l, _ in rows if l == "real")
    print(f"images used: {len(rows)}  (ai={n_ai}, real={n_real})\n")
    print("thr    TP  FN  FP  TN  precision recall  FPR    F1")
    best = None
    for i in range(10, 100, 5):
        t = i / 100
        tp = sum(1 for l, p in rows if l == "ai" and p >= t)
        fn = n_ai - tp
        fp = sum(1 for l, p in rows if l == "real" and p >= t)
        tn = n_real - fp
        prec = tp / (tp + fp) if tp + fp else 0.0
        rec = tp / n_ai if n_ai else 0.0
        fpr = fp / n_real if n_real else 0.0
        f1 = 2 * prec * rec / (prec + rec) if prec + rec else 0.0
        print(f"{t:.2f}  {tp:3d} {fn:3d} {fp:3d} {tn:3d}   {prec:6.3f}  {rec:6.3f} {fpr:6.3f} {f1:6.3f}")
        if fpr <= args.max_fpr and (best is None or f1 > best[1]):
            best = (t, f1, rec, fpr)
    print()
    if best:
        print(f"Best threshold with FPR <= {args.max_fpr}: {best[0]:.2f} "
              f"(F1 {best[1]:.3f}, recall {best[2]:.3f}, FPR {best[3]:.3f})")
    else:
        print(f"No threshold keeps FPR <= {args.max_fpr}. The detector cannot separate these classes well.")


if __name__ == "__main__":
    main()
