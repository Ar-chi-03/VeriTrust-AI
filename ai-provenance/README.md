# ai-provenance (Member 3) - VeriTrustAI

FastAPI service that answers: "Can we trust where this image came from?"
Runs on **port 8001**. Endpoint: `POST /analyze/provenance` (multipart field `file`).

## Setup (once)
```bash
cd ai-provenance
python -m venv venv
venv\Scripts\activate          # Windows      (Mac/Linux: source venv/bin/activate)
pip install -r requirements.txt
```
First run downloads the Hugging Face model (needs internet once; then it is cached).
If `c2pa-python` fails to install, remove it from requirements.txt. The service still runs
and reports `C2PA_NOT_CHECKED` (or install the `c2patool` command-line tool instead).

## Run
```bash
uvicorn main:app --reload --port 8001
```
Open http://localhost:8001/docs, click `/analyze/provenance` -> Try it out -> upload an image.

Quick test without the server: `python try_it.py my_image.jpg`

## What each file does
| File | Purpose |
|---|---|
| `config.py` | Model name, thresholds, risk points. Change numbers here only. |
| `checks/metadata_check.py` | EXIF + PNG text chunks, AI-software and prompt hints |
| `checks/c2pa_check.py` | Content Credentials present? signature valid? |
| `checks/ai_detector.py` | Pretrained Hugging Face classifier -> p_ai (probability AI) |
| `checks/ela_check.py` | Error Level Analysis heatmap (visual evidence only) |
| `analyzer.py` | Combines the checks into risk score, status, confidence, findings |
| `main.py` | FastAPI wrapper |
| `evaluate.py` | Accuracy / precision / recall / F1 / FPR + robustness tests |

## Decision rules (explain these to the jury)
- Valid C2PA signature broken or failing  -> **BLOCK** (hard evidence of tampering)
- AI generator named in metadata, or detector p_ai >= 0.85 -> **FLAG** + required label "AI-generated"
- Detector p_ai 0.50-0.85, or several weak signals (risk >= 50) -> **FLAG**
- Otherwise -> **PASS**
- The AI detector alone never BLOCKs, because it gives probability, not proof.
- Missing C2PA / missing metadata only add small risk (apps strip metadata innocently).
- ELA heatmap is evidence for the human reviewer and does not change the score.

## Output shape
Same as the team contract (module, risk_score, status, confidence, findings) plus an extra
`details` object (sha256, metadata, c2pa, detector output, ELA heatmap, required_labels).
Tell Member 2 about `details.sha256` and `details.required_labels`: useful for the certificate.

## Measure it (for your slide)
Put 15-20+ images in `test-images/real/` and `test-images/ai/`, then run `python evaluate.py`.
Results land in `results/metrics.json` and `results/results.csv`.

## Git
Only edit this folder. Branch `provenance`, merge to `main` when it runs.
