
import json
from io import BytesIO
from pathlib import Path

import imagehash
from PIL import Image, ImageOps, UnidentifiedImageError

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware


# ==========================================
# 1. CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent

REGISTRY_FILE = BASE_DIR / "registry.json"
POLICY_FILE = BASE_DIR / "policies.json"

import os
import tempfile
import cv2

MAX_FILE_SIZE = 50 * 1024 * 1024
MAX_IMAGE_PIXELS = 25_000_000

app = FastAPI(
    title="VERITRUST AI - Rights & Compliance",
    description="Image rights exposure and brand policy assessment",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# ==========================================
# 2. LOAD CONFIGURATION
# ==========================================

def load_json(path):

    try:
        with open(path, "r", encoding="utf-8") as file:
            return json.load(file)

    except FileNotFoundError:
        raise HTTPException(
            status_code=500,
            detail=f"File not found: {path.name}"
        )

    except json.JSONDecodeError:
        raise HTTPException(
            status_code=500,
            detail=f"Invalid JSON: {path.name}"
        )


def load_registry():

    data = load_json(REGISTRY_FILE)

    if not isinstance(data, list):
        raise HTTPException(
            status_code=500,
            detail="Registry must be a list."
        )

    return data


def load_policies():

    data = load_json(POLICY_FILE)

    if not isinstance(data, dict):
        raise HTTPException(
            status_code=500,
            detail="Policies must be an object."
        )

    return data


# ==========================================
# 3. IMAGE VALIDATION
# ==========================================

def prepare_image(image_bytes):

    try:
        image = Image.open(BytesIO(image_bytes))

        if image.width * image.height > MAX_IMAGE_PIXELS:
            raise HTTPException(
                status_code=413,
                detail="Image dimensions are too large."
            )

        image = ImageOps.exif_transpose(image)
        image = image.convert("RGB")

        return image

    except HTTPException:
        raise

    except (
        UnidentifiedImageError,
        OSError,
        ValueError,
        Image.DecompressionBombError
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid or unsupported image."
        )


# ==========================================
# 4. PERCEPTUAL HASHING
# ==========================================

def generate_hash(image):

    return imagehash.phash(image)


def calculate_similarity(hash_one, hash_two):

    distance = hash_one - hash_two
    total_bits = hash_one.hash.size

    similarity = (1 - distance / total_bits) * 100

    return round(similarity, 2), int(distance)


# ==========================================
# 5. RIGHTS REGISTRY MATCHING
# ==========================================

def compare_images(uploaded_image, registry, threshold):

    uploaded_hash = generate_hash(uploaded_image)

    matches = []

    for asset in registry:

        relative_path = asset.get("image")

        if not relative_path:
            continue

        image_path = (BASE_DIR / relative_path).resolve()

        # Prevent paths outside the project directory.
        if not image_path.is_relative_to(BASE_DIR):
            continue

        if not image_path.is_file():
            continue

        try:
            with Image.open(image_path) as reference:

                reference_image = ImageOps.exif_transpose(
                    reference
                ).convert("RGB")

            reference_hash = generate_hash(reference_image)

            similarity, distance = calculate_similarity(
                uploaded_hash,
                reference_hash
            )

            if similarity >= threshold:

                matches.append({
                    "asset_id": asset.get("id"),
                    "matched_asset": asset.get("name"),
                    "category": asset.get("category"),
                    "owner": asset.get("owner"),
                    "similarity": similarity,
                    "hash_distance": distance,
                    "rights_status": asset.get(
                        "rights_status", "unknown"
                    ),
                    "requires_approval": asset.get(
                        "requires_approval", True
                    )
                })

        except (
            UnidentifiedImageError,
            OSError,
            ValueError,
            Image.DecompressionBombError
        ):
            continue

    matches.sort(
        key=lambda item: item["similarity"],
        reverse=True
    )

    return matches


# ==========================================
# 6. BRAND POLICY ENGINE
# ==========================================

def evaluate_policy(matches, policies):

    blocked_ids = set(
        policies.get("blocked_asset_ids", [])
    )

    blocked_categories = set(
        policies.get("blocked_categories", [])
    )

    require_approval = policies.get(
        "require_approval_for_registered_matches",
        True
    )

    findings = []
    status = "PASS"

    for match in matches:

        asset_id = match["asset_id"]
        category = match["category"]

        if (
            asset_id in blocked_ids
            or category in blocked_categories
        ):

            status = "FLAGGED"

            findings.append({
                "code": "RESTRICTED_ASSET_MATCH",
                "message": (
                    f"{match['matched_asset']} matches an asset "
                    "restricted by the configured brand policy."
                ),
                "asset_id": asset_id
            })

        elif (
            require_approval
            or match["requires_approval"]
        ):

            if status != "FLAGGED":
                status = "REVIEW_REQUIRED"

            findings.append({
                "code": "APPROVAL_REQUIRED",
                "message": (
                    f"{match['matched_asset']} requires "
                    "human approval."
                ),
                "asset_id": asset_id
            })

    if not matches:

        findings.append({
            "code": "NO_REGISTERED_MATCH",
            "message": (
                "No matching asset was found in the available "
                "registry. This does not establish legal clearance."
            ),
            "asset_id": None
        })

    return status, findings


# ==========================================
# 7. HOME AND HEALTH ENDPOINTS
# ==========================================

@app.get("/")
def home():

    return {
        "project": "VERITRUST AI",
        "module": "Rights & Compliance",
        "status": "running",
        "docs": "/docs"
    }


@app.get("/health")
def health_check():

    return {
        "service": "VERITRUST Rights & Compliance",
        "status": "running"
    }


# ==========================================
# 8. RIGHTS REGISTRY ENDPOINT
# ==========================================

@app.get("/registry")
def get_registry():

    registry = load_registry()

    return {
        "total_assets": len(registry),
        "assets": [
            {
                "id": asset.get("id"),
                "name": asset.get("name"),
                "category": asset.get("category"),
                "owner": asset.get("owner")
            }
            for asset in registry
        ]
    }


# ==========================================
# 9. IMAGE ANALYSIS ENDPOINT
# ==========================================

def extract_video_frames(video_bytes: bytes, suffix: str = ".mp4", max_frames: int = 6):
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=suffix)
    try:
        with tmp:
            tmp.write(video_bytes)
        cap = cv2.VideoCapture(tmp.name)
        if not cap.isOpened():
            raise HTTPException(status_code=400, detail="Invalid or unreadable video.")
        total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        indices = (
            [int(i * (total - 1) / max(1, min(max_frames, total) - 1))
             for i in range(min(max_frames, total))]
            if total > 0 else [0]
        )
        frames = []
        for idx in sorted(set(indices)):
            cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
            ok, bgr = cap.read()
            if ok and bgr is not None:
                rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
                frames.append(Image.fromarray(rgb))
        cap.release()
        if not frames:
            raise HTTPException(status_code=400, detail="No frames could be extracted from video.")
        return frames
    finally:
        if os.path.exists(tmp.name):
            os.unlink(tmp.name)


@app.post("/analyze")
async def analyze_image(file: UploadFile = File(...)):

    allowed_image_types = {"image/jpeg", "image/png", "image/webp"}
    allowed_video_types = {"video/mp4", "video/webm", "video/quicktime"}

    if file.content_type not in (allowed_image_types | allowed_video_types):
        raise HTTPException(
            status_code=415,
            detail="Only JPG, PNG, WEBP images and MP4, WEBM, MOV videos are supported."
        )

    media_bytes = await file.read(MAX_FILE_SIZE + 1)
    await file.close()

    if not media_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    if len(media_bytes) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="Maximum file size is 50 MB.")

    registry = load_registry()
    policies = load_policies()

    try:
        threshold = float(policies.get("similarity_threshold", 85))
    except (TypeError, ValueError):
        raise HTTPException(status_code=500, detail="Invalid similarity threshold.")

    if not 0 <= threshold <= 100:
        raise HTTPException(status_code=500, detail="Threshold must be between 0 and 100.")

    if file.content_type in allowed_video_types:
        suffix = os.path.splitext(file.filename or "")[1] or ".mp4"
        frames = extract_video_frames(media_bytes, suffix=suffix)
        all_matches = {}
        for frame_img in frames:
            for m in compare_images(frame_img, registry, threshold):
                aid = m["asset_id"]
                if aid not in all_matches or m["similarity"] > all_matches[aid]["similarity"]:
                    all_matches[aid] = m
        matches = sorted(all_matches.values(), key=lambda item: item["similarity"], reverse=True)
    else:
        uploaded_image = prepare_image(media_bytes)
        matches = compare_images(uploaded_image, registry, threshold)

    status, findings = evaluate_policy(matches, policies)

    best_match = matches[0] if matches else None

    evidence = {
        "registry_checked": len(registry),
        "matching_assets_found": len(matches),
        "similarity_threshold": threshold,
        "best_match": best_match,
        "policy_name": policies.get(
            "policy_name",
            "Default Demo Policy"
        ),
        "findings": findings
    }

    return {
        "module": "rights_compliance",
        "status": status,
        "policy_status": status,

        "similarity": (
            best_match["similarity"] if best_match else 0
        ),

        "matched_asset": (
            best_match["matched_asset"] if best_match else None
        ),

        "category": (
            best_match["category"] if best_match else None
        ),

        "matches": matches,
        "total_matches": len(matches),

        "evidence": evidence,
        "findings": findings,

        "disclaimer": (
            "Similarity indicates potential rights exposure only. "
            "It does not establish copyright infringement. "
            "No registry match does not guarantee legal clearance."
        )
    }

