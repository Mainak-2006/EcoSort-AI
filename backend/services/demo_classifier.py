"""Heuristic fallback used ONLY when no trained model is installed.

This is not AI and the API labels it as demo mode everywhere. It looks at
colour distribution and edge density to make a plausible three-way guess so the
UI can be exercised end to end before training finishes. Confidence is capped
at 55% on purpose — a rule-based guess must never look like a trained model.
"""

from __future__ import annotations

import numpy as np
from PIL import Image, ImageFilter

from ml.preprocess import CATEGORIES, open_image

MAX_DEMO_CONFIDENCE = 0.55


def _features(image_bytes: bytes) -> dict[str, float]:
    img = open_image(image_bytes).resize((128, 128), Image.BILINEAR)

    hue, saturation, value = (np.asarray(channel, dtype=np.float32) / 255.0 for channel in img.convert("HSV").split())
    hue_degrees = hue * 360.0

    green = float(((hue_degrees > 70) & (hue_degrees < 170)).mean())
    earth = float((((hue_degrees >= 15) & (hue_degrees <= 70)) & (saturation > 0.22) & (value < 0.8)).mean())
    white = float(((saturation < 0.18) & (value > 0.6)).mean())
    blue = float(((hue_degrees > 175) & (hue_degrees < 265)).mean())
    dark = float((value < 0.22).mean())

    edges = np.asarray(img.convert("L").filter(ImageFilter.FIND_EDGES), dtype=np.float32) / 255.0
    edge_density = float(edges.mean() * 4.0)

    return {
        "green": green,
        "earth": earth,
        "white": white,
        "blue": blue,
        "dark": dark,
        "edge_density": min(edge_density, 1.5),
        "saturation": float(saturation.mean()),
        "brightness": float(value.mean()),
    }


def classify_demo(image_bytes: bytes) -> dict:
    """Return a labelled demo prediction. Never presented as a trained model."""
    features = _features(image_bytes)

    scores = np.array(
        [
            3.0 * features["green"] + 2.2 * features["earth"] + 0.4 * features["saturation"],
            2.2 * features["white"] + 1.5 * features["blue"] + 1.2 * features["edge_density"] + 0.2 * features["brightness"],
            1.2 * (1.0 - max(features["white"], features["green"], features["earth"]))
            + 0.9 * features["dark"]
            + 0.3 * (1.0 - features["saturation"]),
        ],
        dtype=np.float64,
    )
    scores = scores - scores.max()
    probabilities = np.exp(scores / 0.35)
    probabilities /= probabilities.sum()

    # Cap confidence so the demo can never masquerade as a confident model.
    top = int(probabilities.argmax())
    if probabilities[top] > MAX_DEMO_CONFIDENCE:
        others = probabilities.copy()
        others[top] = 0.0
        if (1.0 - probabilities[top]) > 0:
            probabilities = others * ((1.0 - MAX_DEMO_CONFIDENCE) / (1.0 - probabilities[top]))
        else:
            probabilities = np.zeros_like(probabilities)
        probabilities[top] = MAX_DEMO_CONFIDENCE

    probabilities /= probabilities.sum()
    order = np.argsort(probabilities)[::-1]

    return {
        "category": CATEGORIES[int(order[0])],
        "confidence": float(probabilities[order[0]]),
        "top_predictions": [
            {"category": CATEGORIES[int(i)], "confidence": float(probabilities[i])} for i in order
        ],
    }
