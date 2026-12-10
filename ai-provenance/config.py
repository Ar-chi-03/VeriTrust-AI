"""All tunable settings in one place, so thresholds are easy to explain to the jury."""
import os

# Pretrained AI-image detector from Hugging Face.
# TEST several candidates on your own images and keep the best one.
# Check each model's page (model card + licence) before using it.
CANDIDATE_MODELS = [
    "umm-maybe/AI-image-detector",
    "Organika/sdxl-detector",
    "dima806/ai_vs_real_image_detection",
]
MODEL_NAME = os.getenv("DETECTOR_MODEL", CANDIDATE_MODELS[1])

# Decision thresholds on the detector's AI probability (0 to 1)
AI_LIKELY_THRESHOLD = 0.85      # at or above: strong signal -> FLAG
AI_POSSIBLE_THRESHOLD = 0.60    # at or above: weak signal   -> FLAG (lower severity)

# Risk points added by each weak signal (0-100 scale)
RISK_C2PA_MISSING = 15
RISK_METADATA_MISSING = 15
RISK_AI_SOFTWARE_HINT = 40

# Software names in metadata that indicate a generator or editor
AI_SOFTWARE_HINTS = [
    "stable diffusion", "midjourney", "dall-e", "dall·e", "firefly",
    "comfyui", "automatic1111", "novelai", "leonardo", "imagen", "gemini",
]
EDITOR_HINTS = ["photoshop", "gimp", "lightroom", "canva", "snapseed"]
# Detector input handling (see checks/ai_detector.py)
NORMALIZE_JPEG_QUALITY = int(os.getenv("NORMALIZE_JPEG_QUALITY", "90"))   # 0 = off
NORMALIZE_MAX_SIDE = int(os.getenv("NORMALIZE_MAX_SIDE", "1024"))         # 0 = off
MULTI_VIEW = os.getenv("MULTI_VIEW", "1") == "1"                          # average over 4 views