"""Pydantic response models for the public API contract."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


class Prediction(BaseModel):
    category: str
    confidence: float = Field(ge=0, le=1)


class DisposalGuide(BaseModel):
    category: str
    tagline: str
    bin_label: str
    examples: list[str]
    steps: list[str]
    impact: str
    tips: list[str]
    avoid: list[str]
    confidence_note: str


class ModelInfo(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    mode: str
    demo: bool
    version: str
    architecture: str
    load_error: str | None = None
    metrics: dict | None = None


class ClassificationResponse(BaseModel):
    id: str
    image_url: str
    original_filename: str | None
    category: str
    confidence: float
    confidence_label: str
    advisory: str
    low_confidence: bool
    predictions: list[Prediction]
    disposal: DisposalGuide
    created_at: str
    demo_mode: bool
    latency_ms: float
    model: ModelInfo


class HistoryItem(BaseModel):
    id: str
    image_url: str
    original_filename: str | None
    category: str
    confidence: float
    confidence_label: str
    predictions: list[Prediction]
    disposal: DisposalGuide
    created_at: str
    demo_mode: bool
    latency_ms: float | None = None
    model: ModelInfo


class HistoryPage(BaseModel):
    items: list[HistoryItem]
    total: int
    limit: int
    offset: int


class DeleteResponse(BaseModel):
    deleted: int
    message: str


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    categories: list[str]
    model: ModelInfo
    limits: dict
