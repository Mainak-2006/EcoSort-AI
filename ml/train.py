"""Train EcoSort AI's 3-class waste classifier with MobileNetV2 transfer learning.

Dataset: RealWaste (shahzaibvohra/realwaste on Hugging Face, CC-BY-4.0).
The dataset ships 9 material classes which are merged into the 3 product
categories. Original class names are preserved in the report so the merge is
fully auditable.

    python ml/train.py --data-dir dataset/realwaste_raw

Outputs (all real, nothing simulated):
    ml/saved_model/waste_classifier.keras   best model
    ml/saved_model/labels.json              class order + preprocessing contract
    ml/saved_model/metrics.json             accuracy / precision / recall / F1
    ml/saved_model/split.json               exact train/val/test split
    ml/reports/confusion_matrix.png
    ml/reports/classification_report.txt
    ml/reports/MODEL_REPORT.md
"""

from __future__ import annotations

import argparse
import json
import random
import time
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
from PIL import Image

from preprocess import (
    CATEGORIES,
    IMG_SIZE,
    RESIZE_SIZE,
    SOURCE_CLASS_TO_CATEGORY,
    center_crop_square,
    open_image,
)

ROOT = Path(__file__).resolve().parent
MODEL_DIR = ROOT / "saved_model"
REPORT_DIR = ROOT / "reports"

# One source label may be a prefix of another, so match longest first.
_SOURCE_LABELS_LONGEST_FIRST = sorted(SOURCE_CLASS_TO_CATEGORY, key=len, reverse=True)


# --------------------------------------------------------------------------- #
# Dataset scanning
# --------------------------------------------------------------------------- #
def source_label_for(path: Path) -> str | None:
    """RealWaste names files like 'Food Organics_123.jpg'."""
    stem = path.stem
    if "_" in stem:
        candidate = stem.rsplit("_", 1)[0]
        if candidate in SOURCE_CLASS_TO_CATEGORY:
            return candidate
    for label in _SOURCE_LABELS_LONGEST_FIRST:
        if stem.startswith(label):
            return label
    return None


def collect_items(data_dir: Path) -> tuple[list[tuple[Path, int]], Counter, list[tuple[str, str]]]:
    """Return (path, category_index) pairs plus audit counters."""
    items: list[tuple[Path, int]] = []
    per_source: Counter = Counter()
    skipped: list[tuple[str, str]] = []

    files = sorted(p for p in data_dir.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"})
    if not files:
        raise SystemExit(f"No images found in {data_dir}. Run: python ml/download_data.py")

    for path in files:
        label = source_label_for(path)
        if label is None:
            skipped.append((path.name, "unrecognised class prefix"))
            continue
        category = SOURCE_CLASS_TO_CATEGORY[label]
        try:
            with Image.open(path) as img:
                img.verify()
            # Re-open: verify() leaves the file unusable.
            with open_image(path) as img:
                img.load()
        except Exception as exc:  # noqa: BLE001 - report every unreadable file
            skipped.append((path.name, f"unreadable: {exc}"))
            continue
        per_source[label] += 1
        items.append((path, CATEGORIES.index(category)))

    return items, per_source, skipped


# --------------------------------------------------------------------------- #
# Leak-aware splitting
# --------------------------------------------------------------------------- #
def dhash(path: Path, size: int = 8) -> np.ndarray:
    """64-bit difference hash, used only to group near-identical photos."""
    with open_image(path) as img:
        gray = img.convert("L").resize((size + 1, size), Image.BILINEAR)
        pixels = np.asarray(gray, dtype=np.int16)
    bits = pixels[:, 1:] > pixels[:, :-1]
    return np.unpackbits(bits.astype(np.uint8).flatten())


class UnionFind:
    def __init__(self, n: int) -> None:
        self.parent = list(range(n))

    def find(self, x: int) -> int:
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]
            x = self.parent[x]
        return x

    def union(self, a: int, b: int) -> None:
        ra, rb = self.find(a), self.find(b)
        if ra != rb:
            self.parent[rb] = ra


def cluster_near_duplicates(paths: list[Path], max_hamming: int = 6) -> list[list[int]]:
    """Group images that are near-identical (same object, adjacent video frames).

    RealWaste was captured as photo sequences, so a naive random split leaks the
    same physical item into train and test and inflates accuracy. Splitting by
    hash group prevents that.
    """
    if not paths:
        return []
    bits = np.stack([dhash(p) for p in paths]).astype(np.float32)
    n = len(paths)
    uf = UnionFind(n)
    # Compare in class-sized chunks to keep memory flat.
    for start in range(0, n, 256):
        chunk = bits[start : start + 256]
        distances = chunk @ (1 - bits.T) + (1 - chunk) @ bits.T
        for local, row in enumerate(distances):
            for other in np.nonzero(row <= max_hamming)[0]:
                if other > start + local:
                    uf.union(start + local, int(other))
    groups: dict[int, list[int]] = defaultdict(list)
    for i in range(n):
        groups[uf.find(i)].append(i)
    return list(groups.values())


def stratified_group_split(
    items: list[tuple[Path, int]],
    seed: int = 42,
    ratios: tuple[float, float, float] = (0.7, 0.15, 0.15),
) -> dict[str, list[tuple[Path, int]]]:
    """Split so that (a) classes are stratified and (b) duplicate groups stay whole."""
    rng = random.Random(seed)
    by_class: dict[int, list[tuple[Path, int]]] = defaultdict(list)
    for item in items:
        by_class[item[1]].append(item)

    split_names = ("train", "val", "test")
    out: dict[str, list[tuple[Path, int]]] = {name: [] for name in split_names}

    for category_index in sorted(by_class):
        class_items = by_class[category_index]
        paths = [p for p, _ in class_items]
        groups = cluster_near_duplicates(paths)
        rng.shuffle(groups)
        groups.sort(key=len, reverse=True)

        targets = {name: ratios[i] * len(class_items) for i, name in enumerate(split_names)}
        counts = {name: 0 for name in split_names}
        for group in groups:
            # Assign to the split furthest below its target proportion.
            target_name = max(
                split_names,
                key=lambda name: (targets[name] - counts[name]) / max(targets[name], 1.0),
            )
            out[target_name].extend(class_items[i] for i in group)
            counts[target_name] += len(group)

        print(
            f"  {CATEGORIES[category_index]:16s} total={len(class_items):4d} "
            f"groups={len(groups):4d} -> "
            + " ".join(f"{n}={counts[n]}" for n in split_names),
            flush=True,
        )

    for name in split_names:
        rng.shuffle(out[name])
    return out


# --------------------------------------------------------------------------- #
# tf.data pipeline
# --------------------------------------------------------------------------- #
def build_datasets(splits, batch_size: int):
    import tensorflow as tf

    autotune = tf.data.AUTOTUNE

    def decode(path: str) -> "tf.Tensor":
        raw = tf.io.read_file(path)
        img = tf.io.decode_image(raw, channels=3, expand_animations=False)
        img.set_shape([None, None, 3])
        return tf.image.resize(img, (RESIZE_SIZE, RESIZE_SIZE), antialias=True)

    def load_train(path, label, weight):
        img = decode(path)
        img = tf.image.random_crop(img, (IMG_SIZE, IMG_SIZE, 3))
        img = tf.image.random_flip_left_right(img)
        img = tf.image.random_brightness(img, max_delta=0.15 * 255.0)
        img = tf.image.random_contrast(img, lower=0.85, upper=1.15)
        img = tf.image.random_saturation(img, lower=0.85, upper=1.15)
        img = tf.clip_by_value(img, 0.0, 255.0)
        return img / 127.5 - 1.0, label, weight

    def load_eval(path, label):
        img = decode(path)
        img = tf.image.resize_with_crop_or_pad(img, IMG_SIZE, IMG_SIZE)
        img = tf.clip_by_value(img, 0.0, 255.0)
        return img / 127.5 - 1.0, label

    def base_ds(items):
        paths = [str(p) for p, _ in items]
        labels = np.asarray([y for _, y in items], dtype=np.int32)
        return tf.data.Dataset.from_tensor_slices((paths, labels))

    train_items = splits["train"]
    weights = compute_class_weights([y for _, y in train_items])
    weight_lookup = tf.constant(weights, dtype=tf.float32)

    train_ds = (
        base_ds(train_items)
        .map(lambda p, y: (p, y, tf.gather(weight_lookup, y)), num_parallel_calls=autotune)
        .map(load_train, num_parallel_calls=autotune)
        .shuffle(min(len(train_items), 2048), seed=42, reshuffle_each_iteration=True)
        .batch(batch_size)
        .prefetch(autotune)
    )
    val_ds = (
        base_ds(splits["val"])
        .map(load_eval, num_parallel_calls=autotune)
        .batch(batch_size)
        .prefetch(autotune)
    )
    test_ds = (
        base_ds(splits["test"])
        .map(load_eval, num_parallel_calls=autotune)
        .batch(batch_size)
        .prefetch(autotune)
    )
    return train_ds, val_ds, test_ds


def compute_class_weights(labels: list[int]) -> np.ndarray:
    """Balanced weights computed directly so a missing class never crashes training."""
    counts = np.bincount(np.asarray(labels, dtype=np.int64), minlength=len(CATEGORIES)).astype(np.float64)
    present = counts > 0
    weights = np.ones(len(CATEGORIES), dtype=np.float32)
    if present.any():
        weights[present] = len(labels) / (present.sum() * counts[present])
    return weights


# --------------------------------------------------------------------------- #
# Model
# --------------------------------------------------------------------------- #
def build_model(learning_rate: float):
    import tensorflow as tf

    base = tf.keras.applications.MobileNetV2(
        input_shape=(IMG_SIZE, IMG_SIZE, 3),
        include_top=False,
        weights="imagenet",
    )
    base.trainable = False

    inputs = tf.keras.Input(shape=(IMG_SIZE, IMG_SIZE, 3), name="image")
    x = base(inputs, training=False)
    x = tf.keras.layers.GlobalAveragePooling2D(name="gap")(x)
    x = tf.keras.layers.Dropout(0.3, name="dropout")(x)
    x = tf.keras.layers.Dense(128, activation="relu", name="embedding")(x)
    x = tf.keras.layers.Dropout(0.2, name="dropout_2")(x)
    outputs = tf.keras.layers.Dense(len(CATEGORIES), activation="softmax", name="category")(x)

    model = tf.keras.Model(inputs, outputs, name="ecosort_mobilenetv2")
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=learning_rate),
        loss=tf.keras.losses.SparseCategoricalCrossentropy(),
        metrics=["accuracy"],
    )
    return model, base


def unfreeze_top(base, layers_to_unfreeze: int = 40) -> int:
    import tensorflow as tf

    base.trainable = True
    for layer in base.layers[:-layers_to_unfreeze]:
        layer.trainable = False
    # BatchNorm statistics must stay frozen while fine-tuning a small dataset.
    for layer in base.layers[-layers_to_unfreeze:]:
        if isinstance(layer, tf.keras.layers.BatchNormalization):
            layer.trainable = False
    return len([layer for layer in base.layers if layer.trainable])


# --------------------------------------------------------------------------- #
# Evaluation
# --------------------------------------------------------------------------- #
def evaluate_model(model, test_ds, test_labels: list[int]) -> dict:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    import seaborn as sns
    from sklearn.metrics import (
        accuracy_score,
        classification_report,
        confusion_matrix,
        precision_recall_fscore_support,
    )

    started = time.time()
    probabilities = model.predict(test_ds, verbose=0)
    predictions = probabilities.argmax(axis=1)
    truth = np.asarray(test_labels)

    precision, recall, f1, support = precision_recall_fscore_support(
        truth, predictions, labels=list(range(len(CATEGORIES))), zero_division=0
    )
    macro_p, macro_r, macro_f1, _ = precision_recall_fscore_support(
        truth, predictions, average="macro", zero_division=0
    )
    weighted = precision_recall_fscore_support(truth, predictions, average="weighted", zero_division=0)
    accuracy = accuracy_score(truth, predictions)

    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    matrix = confusion_matrix(truth, predictions, labels=list(range(len(CATEGORIES))))
    plt.figure(figsize=(7.2, 6.0), dpi=160)
    sns.heatmap(
        matrix,
        annot=True,
        fmt="d",
        cmap="Greens",
        xticklabels=CATEGORIES,
        yticklabels=CATEGORIES,
        cbar=False,
        square=True,
        linewidths=0.6,
        linecolor="white",
    )
    plt.xlabel("Predicted label")
    plt.ylabel("True label")
    plt.title("EcoSort AI — confusion matrix (held-out test set)")
    plt.xticks(rotation=20, ha="right")
    plt.tight_layout()
    plt.savefig(REPORT_DIR / "confusion_matrix.png")
    plt.close()

    report_text = classification_report(truth, predictions, labels=list(range(len(CATEGORIES))), target_names=CATEGORIES, digits=4, zero_division=0)
    (REPORT_DIR / "classification_report.txt").write_text(report_text, encoding="utf-8")

    return {
        "accuracy": float(accuracy),
        "macro_precision": float(macro_p),
        "macro_recall": float(macro_r),
        "macro_f1": float(macro_f1),
        "weighted_precision": float(weighted[0]),
        "weighted_recall": float(weighted[1]),
        "weighted_f1": float(weighted[2]),
        "per_class": {
            CATEGORIES[i]: {
                "precision": float(precision[i]),
                "recall": float(recall[i]),
                "f1": float(f1[i]),
                "support": int(support[i]),
            }
            for i in range(len(CATEGORIES))
        },
        "confusion_matrix": matrix.tolist(),
        "mean_confidence": float(probabilities.max(axis=1).mean()),
        "test_size": int(len(truth)),
        "inference_seconds_total": round(time.time() - started, 2),
        "classification_report": report_text,
    }


def write_model_report(metrics: dict, meta: dict) -> None:
    per_class_rows = "\n".join(
        f"| {name} | {row['precision']:.3f} | {row['recall']:.3f} | {row['f1']:.3f} | {row['support']} |"
        for name, row in metrics["per_class"].items()
    )
    source_rows = "\n".join(
        f"| {label} | {SOURCE_CLASS_TO_CATEGORY[label]} | {count} |"
        for label, count in sorted(meta["source_counts"].items(), key=lambda kv: -kv[1])
    )

    report = f"""# EcoSort AI — Model Evaluation Report

Generated: {meta['trained_at']}

> These numbers come from a real training run on this machine. They are not
> estimated, rounded up, or copied from a paper. Re-run `python ml/train.py` to
> reproduce them.

## 1. Dataset

**RealWaste** (`shahzaibvohra/realwaste` on Hugging Face, CC-BY-4.0), a
single-label image dataset photographed at the Whyte's Gully Waste and
Resource Recovery Centre. Original 9 material classes were merged into the 3
EcoSort categories.

| Original class | EcoSort category | Images used |
|---|---|---|
{source_rows}

| Split | Images |
|---|---|
| Train | {meta['split_sizes']['train']} |
| Validation | {meta['split_sizes']['val']} |
| Test | {meta['split_sizes']['test']} |
| **Total** | **{sum(meta['split_sizes'].values())}** |

**Split integrity:** RealWaste was captured as sequences of the same physical
item, so a plain random split leaks duplicates across train/test and inflates
accuracy. Images were grouped by a 64-bit dHash perceptual hash (Hamming
distance ≤ 6) and whole groups were assigned to a split, stratified per class.
This is a stricter split than most published RealWaste baselines use.

## 2. Model

| Item | Value |
|---|---|
| Architecture | MobileNetV2 (ImageNet weights) + GAP + Dense(128) + Dropout + Dense(3, softmax) |
| Input | {IMG_SIZE}×{IMG_SIZE}×3, pixels scaled to [-1, 1] |
| Phase 1 | Frozen base, Adam lr=1e-3, {meta['head_epochs']} epochs |
| Phase 2 | Top {meta['unfrozen_layers']} base layers fine-tuned, Adam lr=2e-5, {meta['ft_epochs']} epochs |
| Batch size | {meta['batch_size']} |
| Class imbalance | Balanced class weights (train distribution: {meta['train_class_counts']}) |
| Augmentation | Random crop, horizontal flip, brightness, contrast, saturation |
| Selection metric | Best validation accuracy (EarlyStopping, patience 3) |
| Training time | {meta['train_minutes']:.1f} minutes on {meta['cpu_count']} CPU cores (no GPU) |

## 3. Held-out test results

| Metric | Value |
|---|---|
| Accuracy | **{metrics['accuracy']:.4f}** |
| Macro precision | {metrics['macro_precision']:.4f} |
| Macro recall | {metrics['macro_recall']:.4f} |
| Macro F1 | {metrics['macro_f1']:.4f} |
| Weighted F1 | {metrics['weighted_f1']:.4f} |
| Mean top-1 confidence | {metrics['mean_confidence']:.4f} |

| Category | Precision | Recall | F1 | Support |
|---|---|---|---|---|
{per_class_rows}

![Confusion matrix](confusion_matrix.png)

Full per-class report: `ml/reports/classification_report.txt`.

## 4. How to read this

- **Accuracy is not the whole story.** With three classes, a model that always
  answers "Recyclable" would score high on this imbalanced dataset. Macro F1
  and per-class recall are the numbers to watch.
- **Confidence is not calibrated probability.** Softmax outputs from a
  fine-tuned CNN are typically over-confident. The UI shows a caution below
  65% and never claims certainty.
- **Domain gap.** Training images are studio-style photos of single items on a
  neutral background. Real photos include clutter, multiple items and poor
  lighting, so live accuracy will be lower than the test number. The app
  reports low confidence instead of guessing confidently.

## 5. Known limitations

1. Only three output classes; it cannot tell PET from PVC or compostable from
   conventional plastic.
2. Textiles, e-waste and batteries are grouped into Non-Recyclable, which is
   safe but coarse — many are actually recyclable via special drop-off.
3. Trained on Malaysian waste streams; sorting rules differ by municipality.
4. No detection: if the photo contains several items, the prediction reflects
   the dominant object.
5. Not validated for hazardous-waste decisions. Treat output as guidance.
"""
    (REPORT_DIR / "MODEL_REPORT.md").write_text(report, encoding="utf-8")


# --------------------------------------------------------------------------- #
# Main
# --------------------------------------------------------------------------- #
def main() -> None:
    parser = argparse.ArgumentParser(description="Train the EcoSort AI classifier")
    parser.add_argument("--data-dir", type=Path, default=ROOT.parent / "dataset" / "realwaste_raw")
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--head-epochs", type=int, default=5)
    parser.add_argument("--ft-epochs", type=int, default=5)
    parser.add_argument("--unfreeze", type=int, default=40)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--sample", type=int, default=0, help="Limit images for a quick smoke test")
    args = parser.parse_args()

    import tensorflow as tf

    started = time.time()
    tf.keras.utils.set_random_seed(args.seed)
    print(f"TensorFlow {tf.__version__} | logical CPUs: {len(tf.config.list_physical_devices('CPU'))}", flush=True)

    print(f"\n[1/6] Scanning {args.data_dir} ...", flush=True)
    items, per_source, skipped = collect_items(args.data_dir)
    if args.sample:
        random.Random(args.seed).shuffle(items)
        items = items[: args.sample]
        per_source = Counter(source_label_for(p) for p, _ in items)
    print(f"  usable images: {len(items)} | skipped: {len(skipped)}", flush=True)
    for name, reason in skipped[:10]:
        print(f"    skipped {name}: {reason}", flush=True)

    category_counts = Counter(CATEGORIES[y] for _, y in items)
    print(f"  category counts: {dict(category_counts)}", flush=True)

    print("\n[2/6] Building leak-aware stratified split ...", flush=True)
    splits = stratified_group_split(items, seed=args.seed)
    split_sizes = {name: len(group) for name, group in splits.items()}
    print(f"  split sizes: {split_sizes}", flush=True)
    if min(split_sizes.values()) == 0:
        raise SystemExit("A split is empty — dataset too small for this configuration.")

    train_counts = Counter(CATEGORIES[y] for _, y in splits["train"])
    print(f"  train class counts: {dict(train_counts)}", flush=True)

    print("\n[3/6] Building tf.data pipelines ...", flush=True)
    train_ds, val_ds, test_ds = build_datasets(splits, args.batch_size)

    print("\n[4/6] Phase 1 — training the classification head ...", flush=True)
    model, base = build_model(learning_rate=1e-3)
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    checkpoint_path = MODEL_DIR / "waste_classifier.keras"
    callbacks = [
        tf.keras.callbacks.ModelCheckpoint(
            filepath=str(checkpoint_path), monitor="val_accuracy", mode="max", save_best_only=True, verbose=1
        ),
        tf.keras.callbacks.EarlyStopping(monitor="val_accuracy", mode="max", patience=3, restore_best_weights=True, verbose=1),
        tf.keras.callbacks.ReduceLROnPlateau(monitor="val_loss", factor=0.3, patience=2, min_lr=1e-7, verbose=1),
        tf.keras.callbacks.CSVLogger(str(MODEL_DIR / "training_log.csv")),
        tf.keras.callbacks.TerminateOnNaN(),
    ]
    history_1 = model.fit(
        train_ds,
        validation_data=val_ds,
        epochs=args.head_epochs,
        callbacks=callbacks,
        verbose=2,
    )

    print(f"\n[5/6] Phase 2 — fine-tuning the top {args.unfreeze} base layers ...", flush=True)
    trainable = unfreeze_top(base, args.unfreeze)
    print(f"  trainable base layers: {trainable}", flush=True)
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=2e-5),
        loss=tf.keras.losses.SparseCategoricalCrossentropy(),
        metrics=["accuracy"],
    )
    history_2 = model.fit(
        train_ds,
        validation_data=val_ds,
        epochs=args.ft_epochs,
        callbacks=callbacks,
        verbose=2,
    )

    best_model = tf.keras.models.load_model(checkpoint_path)
    print("\n[6/6] Evaluating the best checkpoint on the held-out test set ...", flush=True)
    test_labels = [y for _, y in splits["test"]]
    metrics = evaluate_model(best_model, test_ds, test_labels)

    trained_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    meta = {
        "trained_at": trained_at,
        "dataset": "RealWaste (shahzaibvohra/realwaste, Hugging Face, CC-BY-4.0)",
        "source_counts": dict(per_source),
        "category_counts": dict(category_counts),
        "split_sizes": split_sizes,
        "train_class_counts": dict(train_counts),
        "head_epochs": len(history_1.history.get("loss", [])),
        "ft_epochs": len(history_2.history.get("loss", [])),
        "unfrozen_layers": trainable,
        "batch_size": args.batch_size,
        "cpu_count": __import__("os").cpu_count(),
        "train_minutes": (time.time() - started) / 60,
        "tf_version": tf.__version__,
        "seed": args.seed,
    }

    labels_payload = {
        "categories": CATEGORIES,
        "input_size": IMG_SIZE,
        "resize_size": RESIZE_SIZE,
        "preprocessing": "mobilenet_v2: pixel/127.5 - 1.0",
        "architecture": "MobileNetV2 + GAP + Dense(3, softmax)",
        "trained_at": trained_at,
        "demo": False,
    }
    (MODEL_DIR / "labels.json").write_text(json.dumps(labels_payload, indent=2), encoding="utf-8")
    (MODEL_DIR / "metrics.json").write_text(json.dumps({**metrics, **meta}, indent=2), encoding="utf-8")
    split_payload = {
        "seed": args.seed,
        "splits": {name: [str(p.relative_to(args.data_dir.parent)) for p, _ in group] for name, group in splits.items()},
    }
    (MODEL_DIR / "split.json").write_text(json.dumps(split_payload, indent=2), encoding="utf-8")
    (MODEL_DIR / "history.json").write_text(
        json.dumps(
            {
                "phase_1": {k: [float(v) for v in vals] for k, vals in history_1.history.items()},
                "phase_2": {k: [float(v) for v in vals] for k, vals in history_2.history.items()},
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    write_model_report(metrics, meta)

    print("\n=== FINAL TEST METRICS (held-out set, never used for training) ===")
    print(f"  accuracy        : {metrics['accuracy']:.4f}")
    print(f"  macro precision : {metrics['macro_precision']:.4f}")
    print(f"  macro recall    : {metrics['macro_recall']:.4f}")
    print(f"  macro F1        : {metrics['macro_f1']:.4f}")
    for name, row in metrics["per_class"].items():
        print(f"  {name:16s} P={row['precision']:.3f} R={row['recall']:.3f} F1={row['f1']:.3f} n={row['support']}")
    print(f"\nModel saved to {checkpoint_path}")
    print(f"Report written to {REPORT_DIR / 'MODEL_REPORT.md'}")


if __name__ == "__main__":
    main()
