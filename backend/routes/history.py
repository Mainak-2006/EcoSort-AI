"""History endpoints: list, read one, delete one, clear all."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query, Request, status

from backend.config import IMAGE_URL_PREFIX, UPLOAD_DIR
from backend.database import db
from backend.models.schemas import (
    DeleteResponse,
    DisposalGuide,
    HistoryItem,
    HistoryPage,
    ModelInfo,
    Prediction,
)
from backend.services.classifier import DEMO_VERSION, ClassifierService
from backend.services.recommendations import confidence_band, get_recommendation
from ml.preprocess import CATEGORIES

router = APIRouter(prefix="/api", tags=["history"])


def _model_info(row: dict, service: ClassifierService | None) -> ModelInfo:
    """Describe how *this* record was produced, not how the server runs now."""
    demo = row.get("model_mode") != "model"
    metrics = None
    if not demo and service is not None:
        metrics = service.status().get("metrics")
    return ModelInfo(
        mode="demo" if demo else "model",
        demo=demo,
        version=row.get("model_version") or DEMO_VERSION,
        architecture="rule-based demo heuristic" if demo else "MobileNetV2 + Dense(3, softmax)",
        load_error=None,
        metrics=metrics,
    )


def _to_item(row: dict, service: ClassifierService | None = None) -> HistoryItem:
    label, _ = confidence_band(float(row["confidence"]))
    # Convert datetime to ISO string for Pydantic validation
    created_at = row["created_at"]
    if hasattr(created_at, "isoformat"):
        created_at = created_at.isoformat()
    return HistoryItem(
        id=row["id"],
        image_url=f"{IMAGE_URL_PREFIX}/{row['image_filename']}",
        original_filename=row.get("original_filename"),
        category=row["category"],
        confidence=float(row["confidence"]),
        confidence_label=label,
        predictions=[Prediction(**item) for item in row["top_predictions"]],
        disposal=DisposalGuide(**get_recommendation(row["category"])),
        created_at=created_at,
        demo_mode=row["model_mode"] != "model",
        latency_ms=row.get("latency_ms"),
        model=_model_info(row, service),
    )


def _delete_image(filename: str) -> None:
    """Delete a stored image, but never escape the uploads directory."""
    uploads_root = UPLOAD_DIR.resolve()
    path = (UPLOAD_DIR / filename).resolve()
    if path.parent == uploads_root:
        path.unlink(missing_ok=True)


@router.get("/history", response_model=HistoryPage)
async def read_history(
    request: Request,
    category: str | None = Query(default=None, description="Filter by category"),
    q: str | None = Query(default=None, max_length=100, description="Search item names"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> HistoryPage:
    if category and category not in CATEGORIES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unknown category '{category}'. Allowed: {', '.join(CATEGORIES)}.",
        )

    service: ClassifierService | None = getattr(request.app.state, "classifier", None)
    rows, total = await db.list_classifications_async(category=category, query=(q or "").strip() or None, limit=limit, offset=offset)
    return HistoryPage(
        items=[_to_item(row, service) for row in rows],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/history/{record_id}", response_model=HistoryItem)
async def read_one(record_id: str, request: Request) -> HistoryItem:
    row = await db.get_classification_async(record_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Classification not found.")
    service: ClassifierService | None = getattr(request.app.state, "classifier", None)
    return _to_item(row, service)


@router.get("/stats")
async def read_stats() -> dict:
    """Real counts for the dashboard cards — never hardcoded in the UI."""
    counts = await db.count_by_category_async()
    categories = {name: counts.get(name, 0) for name in CATEGORIES}
    return {"total": sum(categories.values()), "categories": categories}


@router.delete("/history/{record_id}", response_model=DeleteResponse)
async def delete_one(record_id: str) -> DeleteResponse:
    filename = await db.delete_classification_async(record_id)
    if filename is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Classification not found.")
    _delete_image(filename)
    return DeleteResponse(deleted=1, message="Classification deleted.")


@router.delete("/history", response_model=DeleteResponse)
async def clear_history() -> DeleteResponse:
    filenames = await db.delete_all_classifications_async()
    for filename in filenames:
        _delete_image(filename)
    return DeleteResponse(
        deleted=len(filenames),
        message=f"Cleared {len(filenames)} classification{'s' if len(filenames) != 1 else ''}.",
    )
