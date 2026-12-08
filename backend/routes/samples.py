"""Curated demo images so the app can be explored without a camera.

The three files live in `backend/samples/` and are RealWaste frames
(CC-BY-4.0) chosen to represent each EcoSort category. They are only offered
when present, so a checkout without the dataset still works.
"""

from __future__ import annotations

from fastapi import APIRouter

from backend.config import SAMPLE_DIR, SAMPLE_URL_PREFIX

router = APIRouter(prefix="/api", tags=["samples"])

SAMPLES = [
    {
        "id": "pet-bottle",
        "label": "PET Bottle",
        "description": "Clear rigid plastic bottle",
        "category": "Recyclable",
        "filename": "pet_bottle.jpg",
    },
    {
        "id": "food-scraps",
        "label": "Food Scraps",
        "description": "Organic kitchen waste",
        "category": "Biodegradable",
        "filename": "food_scraps.jpg",
    },
    {
        "id": "foil-wrapper",
        "label": "Foil Wrapper",
        "description": "Multi-layer residual packaging",
        "category": "Non-Recyclable",
        "filename": "foil_wrapper.jpg",
    },
]


@router.get("/samples")
def list_samples() -> dict:
    items = []
    for sample in SAMPLES:
        if (SAMPLE_DIR / sample["filename"]).is_file():
            items.append({**sample, "image_url": f"{SAMPLE_URL_PREFIX}/{sample['filename']}"})
    return {"items": items}
