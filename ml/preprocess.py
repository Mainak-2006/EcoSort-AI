"""Shared image preprocessing for EcoSort AI.

This module is intentionally the single source of truth for how an image is
turned into a model input. The training script, the evaluation script and the
FastAPI backend all import these helpers, so the model never sees a different
distribution in production than it saw during training.

Pipeline (matches MobileNetV2's expected input):
    decode -> EXIF transpose -> RGB -> center crop square
          -> resize to 256x256 -> center crop 224x224
          -> scale pixels from [0, 255] to [-1, 1]
"""

from __future__ import annotations

import io
from pathlib import Path
from typing import Union

import numpy as np
from PIL import Image, ImageOps

# Canonical class order. Never reorder without retraining: the model's output
# index maps to this list via ml/saved_model/labels.json.
CATEGORIES = ["Biodegradable", "Recyclable", "Non-Recyclable"]

# RealWaste source label -> EcoSort category. The model is trained on the three
# EcoSort categories; the source labels are kept for dataset auditing only.
SOURCE_CLASS_TO_CATEGORY = {
    "Food Organics": "Biodegradable",
    "Garden Organics": "Biodegradable",
    "Vegetation": "Biodegradable",
    "Paper": "Recyclable",
    "Cardboard": "Recyclable",
    "Glass": "Recyclable",
    "Metal": "Recyclable",
    "Plastic": "Recyclable",
    "Miscellaneous Trash": "Non-Recyclable",
    "Textile Trash": "Non-Recyclable",
    # Defensive mappings for commonly merged waste datasets.
    "Battery": "Non-Recyclable",
    "Clothes": "Non-Recyclable",
    "Shoes": "Non-Recyclable",
    "Trash": "Non-Recyclable",
    "Biological": "Biodegradable",
}

IMG_SIZE = 224
RESIZE_SIZE = 256
CHANNELS = 3

ImageSource = Union[str, Path, bytes, bytearray, io.BytesIO, Image.Image]


def open_image(source: ImageSource) -> Image.Image:
    """Open any supported source as an RGB PIL image with EXIF rotation applied."""
    if isinstance(source, Image.Image):
        img = source
    elif isinstance(source, (bytes, bytearray)):
        img = Image.open(io.BytesIO(source))
    elif isinstance(source, io.BytesIO):
        source.seek(0)
        img = Image.open(source)
    else:
        img = Image.open(source)

    img = ImageOps.exif_transpose(img)
    if img.mode in ("RGBA", "LA", "P"):
        # Flatten transparency onto white so JPEG re-encoding never turns it black.
        img = img.convert("RGBA")
        background = Image.new("RGBA", img.size, (255, 255, 255, 255))
        img = Image.alpha_composite(background, img)
    return img.convert("RGB")


def center_crop_square(img: Image.Image) -> Image.Image:
    width, height = img.size
    side = min(width, height)
    left = (width - side) // 2
    top = (height - side) // 2
    return img.crop((left, top, left + side, top + side))


def load_for_inference(source: ImageSource) -> Image.Image:
    """Return the exact 224x224 RGB image the model is trained on."""
    img = open_image(source)
    img = center_crop_square(img).resize((RESIZE_SIZE, RESIZE_SIZE), Image.BICUBIC)
    offset = (RESIZE_SIZE - IMG_SIZE) // 2
    return img.crop((offset, offset, offset + IMG_SIZE, offset + IMG_SIZE))


def to_model_input(img: Image.Image) -> np.ndarray:
    """Scale a 224x224 RGB PIL image to MobileNetV2's [-1, 1] input range."""
    array = np.asarray(img, dtype=np.float32)
    return array / 127.5 - 1.0


def preprocess(source: ImageSource) -> np.ndarray:
    """Full pipeline: arbitrary image -> float32 array with shape (1, 224, 224, 3)."""
    return np.expand_dims(to_model_input(load_for_inference(source)), axis=0)


def preprocess_many(sources: list[ImageSource]) -> np.ndarray:
    """Batch version of :func:`preprocess` -> (n, 224, 224, 3)."""
    return np.stack([to_model_input(load_for_inference(s)) for s in sources])


def save_jpeg(source: ImageSource, destination: Path, max_side: int = 1600, quality: int = 90) -> None:
    """Re-encode an upload as a clean, EXIF-stripped JPEG.

    Re-encoding is a security control as much as a size control: it drops any
    embedded payloads/metadata and guarantees the stored file is a real JPEG.
    """
    img = open_image(source)
    if max(img.size) > max_side:
        img.thumbnail((max_side, max_side), Image.LANCZOS)
    destination.parent.mkdir(parents=True, exist_ok=True)
    img.save(destination, format="JPEG", quality=quality, optimize=True)


def encode_jpeg_data_url(source: ImageSource, max_side: int = 1024, quality: int = 85) -> str:
    """Encode an image as a data URL without ever writing it to disk.

    Used when a scan is classified with persistence turned off, so the response
    can still show a preview while nothing is stored.
    """
    import base64

    img = open_image(source)
    if max(img.size) > max_side:
        img.thumbnail((max_side, max_side), Image.LANCZOS)
    buffer = io.BytesIO()
    img.save(buffer, format="JPEG", quality=quality, optimize=True)
    encoded = base64.b64encode(buffer.getvalue()).decode("ascii")
    return f"data:image/jpeg;base64,{encoded}"
