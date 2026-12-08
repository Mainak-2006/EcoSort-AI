"""POST /api/classify — validate an upload, store it, classify it, save history."""

from __future__ import annotations

import io
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile, status
from PIL import Image

from backend.config import (
    ALLOWED_CONTENT_TYPES,
    ALLOWED_PIL_FORMATS,
    IMAGE_URL_PREFIX,
    MAX_IMAGE_SIDE,
    MAX_UPLOAD_BYTES,
    MAX_UPLOAD_MB,
    UPLOAD_DIR,
)
from backend.database import db
from backend.models.schemas import (
    ClassificationResponse,
    DisposalGuide,
    ModelInfo,
    Prediction,
)
from backend.services.classifier import ClassifierService
from backend.services.recommendations import confidence_band, get_recommendation
from ml.preprocess import encode_jpeg_data_url, save_jpeg

router = APIRouter(prefix="/api", tags=["classification"])

CHUNK_SIZE = 64 * 1024


async def _read_limited(upload: UploadFile) -> bytes:
    """Read an upload without ever buffering more than the configured limit."""
    data = bytearray()
    while True:
        chunk = await upload.read(CHUNK_SIZE)
        if not chunk:
            break
        data.extend(chunk)
        if len(data) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"Image is larger than the {MAX_UPLOAD_MB} MB limit.",
            )
    if not data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="The uploaded file is empty.")
    return bytes(data)


def _validate_image(data: bytes) -> tuple[str, tuple[int, int]]:
    """Confirm bytes are a real, supported, sane image before touching the disk."""
    try:
        with Image.open(io.BytesIO(data)) as img:
            image_format = img.format
            size = img.size
            img.verify()
    except Exception as exc:  # noqa: BLE001 - any decoder error is a client error
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="That file could not be decoded as an image. Try a JPG, PNG, or WEBP.",
        ) from exc

    if image_format not in ALLOWED_PIL_FORMATS:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported image format: {image_format}. Use JPG, PNG, or WEBP.",
        )
    width, height = size
    if width > MAX_IMAGE_SIDE or height > MAX_IMAGE_SIDE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Image dimensions are too large ({width}x{height}). Maximum is {MAX_IMAGE_SIDE}px per side.",
        )
    if width < 32 or height < 32:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Image is too small to classify.")
    return image_format or "unknown", size


def _guide(category: str) -> DisposalGuide:
    return DisposalGuide(**get_recommendation(category))


@router.post("/classify", response_model=ClassificationResponse, status_code=status.HTTP_201_CREATED)
async def classify_waste(
    request: Request,
    file: UploadFile = File(...),
    persist: bool = Form(True),
) -> ClassificationResponse:
    service: ClassifierService = request.app.state.classifier

    if file.content_type and file.content_type.split(";")[0].strip().lower() not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported content type '{file.content_type}'. Upload a JPG, PNG, or WEBP image.",
        )

    data = await _read_limited(file)
    _validate_image(data)

    record_id = uuid4().hex
    stored_name = f"{record_id}.jpg"
    destination = UPLOAD_DIR / stored_name

    try:
        if persist:
            save_jpeg(data, destination)
            image_url = f"{IMAGE_URL_PREFIX}/{stored_name}"
        else:
            image_url = encode_jpeg_data_url(data)
    except Exception as exc:  # noqa: BLE001
        destination.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The image could not be processed. Try a different file.",
        ) from exc

    try:
        prediction = service.predict(data)
    except Exception as exc:  # noqa: BLE001
        destination.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Classification failed. Please try again.",
        ) from exc

    category = prediction["category"]
    confidence = float(prediction["confidence"])
    label, advisory = confidence_band(confidence)
    created_at = db.utc_now_iso()
    top_predictions = prediction["top_predictions"]

    if persist:
        db.insert_classification(
            {
                "id": record_id,
                "image_filename": stored_name,
                "original_filename": Path(file.filename).name[:255] if file.filename else None,
                "category": category,
                "confidence": confidence,
                "top_predictions": top_predictions,
                "model_mode": service.mode,
                "model_version": service.version,
                "latency_ms": prediction["latency_ms"],
                "created_at": created_at,
            }
        )

    return ClassificationResponse(
        id=record_id,
        image_url=image_url,
        original_filename=Path(file.filename).name[:255] if file.filename else None,
        category=category,
        confidence=confidence,
        confidence_label=label,
        advisory=advisory,
        low_confidence=confidence < 0.65,
        predictions=[Prediction(**item) for item in top_predictions],
        disposal=_guide(category),
        created_at=created_at,
        demo_mode=bool(prediction["demo_mode"]),
        latency_ms=float(prediction["latency_ms"]),
        model=ModelInfo(**service.status()),
    )
