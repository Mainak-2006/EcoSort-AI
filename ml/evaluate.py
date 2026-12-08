"""Re-evaluate a saved EcoSort model on the exact test split recorded at training time.

    python ml/evaluate.py

Uses ml/saved_model/split.json so the test set cannot drift between runs.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from preprocess import CATEGORIES

ROOT = Path(__file__).resolve().parent
MODEL_DIR = ROOT / "saved_model"


def main() -> None:
    parser = argparse.ArgumentParser(description="Re-evaluate the saved EcoSort model")
    parser.add_argument("--model", type=Path, default=MODEL_DIR / "waste_classifier.keras")
    parser.add_argument("--split", type=Path, default=MODEL_DIR / "split.json")
    parser.add_argument("--dataset-root", type=Path, default=ROOT.parent / "dataset")
    parser.add_argument("--batch-size", type=int, default=32)
    args = parser.parse_args()

    import tensorflow as tf

    from train import build_datasets, evaluate_model

    if not args.model.exists() or not args.split.exists():
        raise SystemExit("Missing model or split metadata. Train first: python ml/train.py")

    split_payload = json.loads(args.split.read_text(encoding="utf-8"))
    splits = {
        name: [(args.dataset_root / rel, CATEGORIES.index(_category_of(rel))) for rel in paths]
        for name, paths in split_payload["splits"].items()
    }
    _, _, test_ds = build_datasets(splits, args.batch_size)

    model = tf.keras.models.load_model(args.model)
    metrics = evaluate_model(model, test_ds, [label for _, label in splits["test"]])

    print(f"Accuracy        : {metrics['accuracy']:.4f}")
    print(f"Macro precision : {metrics['macro_precision']:.4f}")
    print(f"Macro recall    : {metrics['macro_recall']:.4f}")
    print(f"Macro F1        : {metrics['macro_f1']:.4f}")
    print("\n" + metrics["classification_report"])


def _category_of(relative_path: str) -> str:
    """Recover the EcoSort category from the RealWaste filename in split.json."""
    from train import source_label_for

    label = source_label_for(Path(relative_path))
    if label is None:
        raise SystemExit(f"Cannot map {relative_path} to a category")
    from preprocess import SOURCE_CLASS_TO_CATEGORY

    return SOURCE_CLASS_TO_CATEGORY[label]


if __name__ == "__main__":
    main()
