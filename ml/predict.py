"""Run a prediction with the trained EcoSort model.

    python ml/predict.py path/to/image.jpg --top-k 3

Also importable:

    from predict import Predictor
    predictor = Predictor()
    result = predictor.predict(open("peel.jpg", "rb").read())
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np

from preprocess import CATEGORIES, preprocess

MODEL_DIR = Path(__file__).resolve().parent / "saved_model"
DEFAULT_MODEL = MODEL_DIR / "waste_classifier.keras"
DEFAULT_LABELS = MODEL_DIR / "labels.json"


class Predictor:
    """Thin wrapper around the saved Keras model with flip test-time augmentation."""

    def __init__(self, model_path: Path | str = DEFAULT_MODEL, labels_path: Path | str = DEFAULT_LABELS):
        import tensorflow as tf

        model_path = Path(model_path)
        labels_path = Path(labels_path)
        if not model_path.exists():
            raise FileNotFoundError(
                f"No trained model at {model_path}. Run `python ml/train.py` or use the app's demo mode."
            )
        self.model = tf.keras.models.load_model(model_path)
        labels = json.loads(labels_path.read_text(encoding="utf-8")) if labels_path.exists() else {}
        self.categories: list[str] = labels.get("categories", CATEGORIES)
        self.version: str = labels.get("trained_at", "unknown")

    def predict(self, image, top_k: int = 3, tta: bool = True) -> dict:
        batch = preprocess(image)
        if tta:
            batch = np.concatenate([batch, batch[:, :, ::-1]], axis=0)
        probabilities = np.asarray(self.model(batch, training=False))
        if tta:
            probabilities = probabilities.mean(axis=0, keepdims=True)

        scores = probabilities[0]
        order = scores.argsort()[::-1][:top_k]
        return {
            "category": self.categories[int(order[0])],
            "confidence": float(scores[order[0]]),
            "predictions": [
                {"category": self.categories[int(i)], "confidence": float(scores[i])} for i in order
            ],
        }


def main() -> None:
    parser = argparse.ArgumentParser(description="Classify waste images")
    parser.add_argument("images", nargs="+", type=Path)
    parser.add_argument("--top-k", type=int, default=3)
    parser.add_argument("--no-tta", action="store_true", help="Disable flip test-time augmentation")
    parser.add_argument("--json", action="store_true", help="Emit JSON instead of a table")
    args = parser.parse_args()

    predictor = Predictor()
    results = []
    for image_path in args.images:
        result = predictor.predict(image_path, top_k=args.top_k, tta=not args.no_tta)
        result["image"] = str(image_path)
        results.append(result)
        if not args.json:
            print(f"\n{image_path}")
            print(f"  -> {result['category']}  ({result['confidence'] * 100:.2f}%)")
            for item in result["predictions"][1:]:
                print(f"     {item['category']:16s} {item['confidence'] * 100:5.2f}%")

    if args.json:
        print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
