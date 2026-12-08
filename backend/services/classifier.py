"""Model loading and inference.

The service degrades explicitly: if a trained model is missing or fails to
load, every response is marked `demo_mode: true` and served by the heuristic.
There is no code path that pretends a heuristic is a trained network.
"""

from __future__ import annotations

import json
import logging
import threading
import time
from typing import Any

import numpy as np

from backend.config import LABELS_PATH, METRICS_PATH, MODEL_PATH
from backend.services.demo_classifier import classify_demo
from ml.preprocess import CATEGORIES, preprocess

logger = logging.getLogger("ecosort.classifier")

DEMO_VERSION = "demo-heuristic-v1"


class ClassifierService:
    def __init__(self) -> None:
        self._model = None
        self._lock = threading.Lock()
        self.mode = "demo"
        self.version = DEMO_VERSION
        self.load_error: str | None = None
        self.metrics: dict[str, Any] | None = None

    # ------------------------------------------------------------------ #
    # Lifecycle
    # ------------------------------------------------------------------ #
    def load(self) -> None:
        if not MODEL_PATH.exists():
            self.mode = "demo"
            self.version = DEMO_VERSION
            self.load_error = None
            logger.warning("No trained model at %s — running in clearly-labelled demo mode.", MODEL_PATH)
            return

        try:
            import tensorflow as tf

            tf.get_logger().setLevel("ERROR")
            model = tf.keras.models.load_model(MODEL_PATH)

            labels: dict[str, Any] = {}
            if LABELS_PATH.exists():
                labels = json.loads(LABELS_PATH.read_text(encoding="utf-8"))
            if labels.get("categories"):
                expected = labels["categories"]
                if list(expected) != list(CATEGORIES):
                    raise ValueError(f"labels.json order {expected} does not match {CATEGORIES}")

            self._model = model
            self.mode = "model"
            self.version = labels.get("trained_at", "trained-model")
            self.load_error = None

            if METRICS_PATH.exists():
                try:
                    self.metrics = json.loads(METRICS_PATH.read_text(encoding="utf-8"))
                except json.JSONDecodeError:
                    self.metrics = None

            logger.info("Loaded trained model %s (version %s).", MODEL_PATH.name, self.version)
        except Exception as exc:  # noqa: BLE001 - fall back loudly, never silently
            self._model = None
            self.mode = "demo"
            self.version = DEMO_VERSION
            self.load_error = str(exc)
            logger.exception("Failed to load model — falling back to demo mode: %s", exc)

    @property
    def is_demo(self) -> bool:
        return self._model is None

    def status(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "mode": self.mode,
            "demo": self.is_demo,
            "version": self.version,
            "architecture": "MobileNetV2 + Dense(3, softmax)" if not self.is_demo else "rule-based demo heuristic",
            "load_error": self.load_error,
        }
        if self.metrics:
            payload["metrics"] = {
                "accuracy": self.metrics.get("accuracy"),
                "macro_f1": self.metrics.get("macro_f1"),
                "test_size": self.metrics.get("test_size"),
                "trained_at": self.metrics.get("trained_at"),
            }
        return payload

    # ------------------------------------------------------------------ #
    # Inference
    # ------------------------------------------------------------------ #
    def predict(self, image_bytes: bytes) -> dict[str, Any]:
        started = time.perf_counter()

        if self._model is None:
            result = classify_demo(image_bytes)
        else:
            result = self._predict_model(image_bytes)

        result["latency_ms"] = round((time.perf_counter() - started) * 1000, 1)
        result["demo_mode"] = self.is_demo
        return result

    def _predict_model(self, image_bytes: bytes) -> dict[str, Any]:
        batch = preprocess(image_bytes)
        # Horizontal-flip test-time augmentation: average the two views.
        flipped = batch[:, :, ::-1, :]
        with self._lock:  # Keras models are not guaranteed thread-safe
            probabilities = np.asarray(self._model(np.concatenate([batch, flipped], axis=0), training=False))
        probabilities = probabilities.mean(axis=0)

        order = np.argsort(probabilities)[::-1]
        return {
            "category": CATEGORIES[int(order[0])],
            "confidence": float(probabilities[order[0]]),
            "top_predictions": [
                {"category": CATEGORIES[int(i)], "confidence": float(probabilities[i])} for i in order
            ],
        }
