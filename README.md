# EcoSort AI

**AI-based waste classification that tells you what to do with the item, not just what it is.**

Upload or photograph a piece of waste. EcoSort classifies it into one of three categories — **Biodegradable**, **Recyclable**, or **Non-Recyclable** — shows the confidence and the top-3 probability breakdown, then gives a concrete disposal plan: which bin, how to prepare the item, and what to avoid.

Built as a complete local MVP: a MobileNetV2 transfer-learning model, a FastAPI inference server, a SQLite-backed history, and a responsive React dashboard. No paid APIs, no cloud inference, no hardcoded predictions.

---

## Highlights

| | |
|---|---|
| **Real model, real numbers** | MobileNetV2 fine-tuned on RealWaste — **94.39% held-out test accuracy**, 92.57% macro F1. Precision, recall, F1, per-class breakdown, and a confusion matrix are generated from a leak-aware test split — see `ml/reports/MODEL_REPORT.md`. |
| **Honest fallback** | If no trained model file is present, the API runs in **demo mode**: a transparent colour heuristic capped at 55% confidence, labelled `demo_mode: true` in every response and shown as a badge in the UI. It never pretends to be the CNN. |
| **Disposal guidance** | Every result carries a bin label, ordered preparation steps, environmental-impact context, practical tips, and mistakes to avoid. |
| **Camera + drag & drop** | Preview before classifying, client-side type/size validation, and server-side validation on top. Three curated sample images let you test the model without hunting for a photo. |
| **History that stays local** | Every classification is timestamped and stored in SQLite with its image. Search by filename, filter by category, delete one record, or clear everything. |
| **Local-only workspace** | A sidebar app shell (Dashboard, Classify Waste, History, About, Settings) with live per-category stats and a model status card. Settings can disable persistence and pick a default history filter. |
| **Leak-aware evaluation** | RealWaste contains near-duplicate frames from video sequences. Splits are built from perceptual-hash groups so near-duplicates cannot straddle train and test. |

---

## Stack

| Layer | Choice |
|---|---|
| Model | TensorFlow 2.20 / Keras — MobileNetV2 (ImageNet) + GAP + Dense(128) + Dropout + Dense(3, softmax) |
| Training | Two-phase transfer learning, balanced class weights, flip TTA at inference |
| API | FastAPI + Uvicorn, Pydantic response models |
| Storage | SQLite (WAL) via the standard library `sqlite3` — no ORM |
| Frontend | React 18 + Vite 5 + Tailwind CSS 3 + lucide-react + React Router |
| Dataset | [RealWaste](https://huggingface.co/datasets/shahzaibvohra/realwaste) — CC-BY-4.0, 4,752 images, 9 source classes |

---

## Quickstart

### 1. Backend

```bash
python3.12 -m venv .venv            # or: uv venv --python 3.12 .venv
source .venv/bin/activate
pip install -r backend/requirements.txt

uvicorn backend.main:app --reload --port 8000
```

- API docs: <http://127.0.0.1:8000/docs>
- Health/model info: <http://127.0.0.1:8000/>
- Without `ml/saved_model/waste_classifier.keras`, the server starts in **demo mode**.
- A trained model sits in `ml/saved_model/`, so the API serves real predictions out of the box. Retrain with `python ml/train.py` and restart the API to pick up new weights. The 24 MB checkpoint is git-ignored, so keep a copy or fetch it from the release artifacts when you clone.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

Vite proxies `/api`, `/uploads`, and `/samples` to `http://127.0.0.1:8000`, so the default setup needs no environment variables. For a separate deployment, set `VITE_API_URL` to the API origin and add the frontend origin to `ECOSORT_FRONTEND_ORIGINS` on the server.

Production build:

```bash
npm run build      # frontend/dist
```

### 3. Train the model (optional — the trained weights ship with this repo)

```bash
# 1. Download RealWaste (≈1.4 GB) into dataset/realwaste_raw/
python ml/download_data.py

# 2. Train + evaluate + write the report (~20 min on 16 CPU cores)
python ml/train.py

# 3. Smoke-test the pipeline without waiting for a full run
python ml/train.py --sample 200 --head-epochs 1 --ft-epochs 1
```

Training writes:

```
ml/saved_model/waste_classifier.keras   # model
ml/saved_model/labels.json              # class order + preprocessing contract
ml/saved_model/metrics.json             # held-out metrics + run metadata
ml/saved_model/split.json               # exact train/val/test membership
ml/saved_model/history.json             # per-epoch curves
ml/reports/MODEL_REPORT.md              # human-readable evaluation report
ml/reports/confusion_matrix.png
ml/reports/classification_report.txt
```

Restart the API after training so it loads the new model.

### 4. CLI inference

```bash
python ml/predict.py path/to/photo.jpg --top-k 3
python ml/predict.py dataset/realwaste_raw/*.jpg --json --no-tta
```

---

## Dataset → 3 categories

RealWaste ships nine material classes. They are mapped deterministically in `ml/preprocess.py` so training, evaluation, and serving always agree:

| Source class | EcoSort category |
|---|---|
| Food Organics, Garden Organics, Vegetation | **Biodegradable** |
| Paper, Cardboard, Glass, Metal, Plastic | **Recyclable** |
| Miscellaneous Trash, Textile Trash | **Non-Recyclable** |

This mapping is a design choice, not a ground truth: "Recyclable" means *accepted by a typical municipal recycling stream when clean*, which is why disposal steps tell you to rinse and separate first. Local rules always win.

> RealWaste, M. A. (2023). *RealWaste: A Novel Real-Life Data Set for Landfill Waste Classification Using Deep Learning.* CC-BY-4.0.

---

## Training and evaluation

### Leak-aware splitting

RealWaste images are frames from video, so visually near-identical images can land on both sides of a naive random split and inflate accuracy. `ml/train.py`:

1. Computes a 64-bit dHash for every image.
2. Unions images whose Hamming distance is ≤ 6 into one group.
3. Assigns whole groups to train/val/test with a **stratified 70/15/15** split.

Groups, not images, are the unit of splitting — a duplicate frame can never leak from train into test.

### Two-phase transfer learning

| Phase | Trainable | LR | Epochs |
|---|---|---|---|
| 1 — head | Base frozen; GAP + Dense head only | `1e-3` | 5 |
| 2 — fine-tune | Top 40 MobileNetV2 layers + head | `2e-5` | 5 |

- Balanced class weights so the smaller mapped classes are not ignored.
- Light augmentation: horizontal flip, small rotation/zoom, brightness.
- Input: resize 256 → center-crop 224 → `x/127.5 − 1` (the shared contract in `ml/preprocess.py`).
- Best checkpoint selected on validation accuracy.
- Inference averages the image and its horizontal flip (TTA).

### Results

<!-- RESULTS:START -->
Trained on this machine in **19.7 minutes on 16 CPU cores** (no GPU). These are the final held-out test numbers, produced by the run that generated `ml/saved_model/metrics.json`:

| Metric | Value |
|---|---|
| Test accuracy | **94.39%** |
| Macro precision | 91.67% |
| Macro recall | 93.52% |
| Macro F1 | 92.57% |
| Weighted F1 | 94.43% |
| Mean top-1 confidence | 96.48% |

| Category | Precision | Recall | F1 | Test images |
|---|---|---|---|---|
| Biodegradable | 0.940 | 0.984 | 0.962 | 127 |
| Recyclable | 0.976 | 0.953 | 0.964 | 464 |
| Non-Recyclable | 0.835 | 0.869 | 0.851 | 122 |

Split: 3,326 train / 713 validation / 713 test, grouped by perceptual hash before splitting so near-duplicate frames cannot leak. The weakest class is **Non-Recyclable** precision (83.5%) — the model sometimes reads residual material as recyclable, which is why low-confidence results are flagged in the UI.

Full report, confusion matrix, and per-class breakdown: **`ml/reports/MODEL_REPORT.md`**. The API exposes the same metrics at `GET /api/meta`, and the UI reads them at runtime — nothing is typed into the frontend by hand.
<!-- RESULTS:END -->

---

## API

Base URL: `http://127.0.0.1:8000`

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/` | Service info, categories, model mode/version/metrics, upload limits |
| `GET` | `/api/health` | Same payload as `/`, reachable through the dev proxy |
| `GET` | `/api/meta` | Category descriptions, model info, limits, and storage paths for the UI |
| `GET` | `/api/stats` | Live per-category counts from SQLite (never hardcoded) |
| `GET` | `/api/samples` | Sample images shipped in `backend/samples/` (only ones present on disk) |
| `POST` | `/api/classify` | Multipart upload (`file`, optional `persist`), returns full classification |
| `GET` | `/api/history` | Paginated history. Query: `category`, `q`, `limit` (1–200), `offset` |
| `GET` | `/api/history/{id}` | One classification |
| `DELETE` | `/api/history/{id}` | Delete one record and its image |
| `DELETE` | `/api/history` | Clear all records and images |

### `POST /api/classify`

```bash
curl -X POST http://127.0.0.1:8000/api/classify \
  -F "file=@banana-peel.jpg" \
  -F "persist=true"
```

Send `persist=false` to classify without writing to SQLite or the uploads folder. The response then carries a
`data:image/jpeg;base64,…` preview instead of an `/uploads/...` URL — the dashboard uses this when the
"Save scans to history" preference is off.

```json
{
  "id": "a7e72f96…",
  "image_url": "/uploads/a7e72f96….jpg",
  "original_filename": "banana-peel.jpg",
  "category": "Biodegradable",
  "confidence": 0.943,
  "confidence_label": "High confidence",
  "advisory": "…",
  "low_confidence": false,
  "predictions": [
    { "category": "Biodegradable", "confidence": 0.943 },
    { "category": "Recyclable", "confidence": 0.041 },
    { "category": "Non-Recyclable", "confidence": 0.016 }
  ],
  "disposal": {
    "category": "Biodegradable",
    "tagline": "…",
    "bin_label": "Compost / green bin",
    "examples": ["…"],
    "steps": ["…"],
    "impact": "…",
    "tips": ["…"],
    "avoid": ["…"],
    "confidence_note": "…"
  },
  "created_at": "2026-12-08T20:39:12+00:00",
  "demo_mode": false,
  "latency_ms": 182.4,
  "model": { "mode": "model", "demo": false, "version": "…", "architecture": "…", "metrics": { "…": "…" } }
}
```

### Validation and limits

- Accepted types: JPG/JPEG, PNG, WEBP (content-type **and** decoded PIL format are checked — a renamed `.txt` is rejected).
- Max upload: **8 MB** (`ECOSORT_MAX_UPLOAD_MB`), rejected with HTTP 413.
- Max decoded dimensions: 8000 px per side (decompression-bomb guard).
- Unknown history category filter → HTTP 400; unknown id → HTTP 404.
- Nothing is written to the DB or disk until the image passes validation.

### Configuration

All via environment variables:

| Variable | Default |
|---|---|
| `ECOSORT_MODEL_DIR` | `ml/saved_model` |
| `ECOSORT_UPLOAD_DIR` | `backend/uploads` |
| `ECOSORT_SAMPLE_DIR` | `backend/samples` |
| `ECOSORT_DB_PATH` | `backend/database/ecosort.db` |
| `ECOSORT_MAX_UPLOAD_MB` | `8` |
| `ECOSORT_FRONTEND_ORIGINS` | `localhost:5173`, `127.0.0.1:5173`, `:4173` variants |

---

## Project structure

```
EcoSort-AI/
├── backend/
│   ├── main.py                 # app wiring, lifespan model load, CORS, static uploads/samples
│   ├── config.py               # env-driven paths and limits
│   ├── database/db.py          # SQLite schema + queries (WAL), search, stats
│   ├── models/schemas.py       # Pydantic API contract
│   ├── routes/classify.py      # upload validation, inference, optional persistence
│   ├── routes/history.py       # list / read / delete / clear / stats
│   ├── routes/samples.py       # curated sample images for the dashboard
│   ├── samples/                # pet_bottle.jpg, food_scraps.jpg, foil_wrapper.jpg
│   ├── services/classifier.py  # model load, flip-TTA inference, demo fallback
│   ├── services/demo_classifier.py
│   ├── services/recommendations.py
│   └── requirements.txt
├── ml/
│   ├── preprocess.py           # category order, mapping, shared tensor contract
│   ├── download_data.py        # fetch RealWaste from Hugging Face
│   ├── train.py                # leak-aware split, 2-phase training, report
│   ├── evaluate.py             # re-evaluate a saved checkpoint
│   ├── predict.py              # CLI inference (table or JSON)
│   ├── saved_model/            # generated by training
│   └── reports/                # generated by training
├── dataset/                    # downloaded RealWaste images (git-ignored)
├── frontend/
│   ├── src/
│   │   ├── pages/              # Home, Classify (dashboard), Result, History, About, Settings, NotFound
│   │   ├── components/         # AppShell, Dropzone, ConfidenceRing, PredictionBars, …
│   │   ├── services/api.js     # typed fetch wrapper + ApiError
│   │   └── lib/                # categories, formatting, validation
│   └── vite.config.js          # dev proxy to FastAPI
└── README.md
```

---

## Design notes

- **Forest-green dashboard**: deep `#0f3d2e` hero, emerald accents, cream background, white rounded cards, soft shadows.
- **Two layouts**: a marketing site (Home, About) with the top nav, and a sidebar app shell for Dashboard, History, Result, and Settings.
- Category colour-coding is consistent everywhere: lime = biodegradable, sky = recyclable, slate = residual.
- Confidence is shown as an animated ring plus a top-3 bar breakdown (relative widths, absolute labels).
- Low-confidence predictions surface an amber advisory instead of hiding uncertainty.
- Drag & drop, device camera capture (`capture="environment"`), preview with replace/remove, and a staged loading checklist.
- Keyboard focus rings, `aria-live` loading state, labelled dialogs, `prefers-reduced-motion` support, responsive down to small phones.

---

## Limitations

- **Three coarse categories.** The model cannot tell PET from PVC, or compostable from conventional plastic. Treat the label as a sorting hint.
- **Domain shift.** RealWaste was photographed in a controlled setting; clutter, occlusion, and unusual lighting degrade accuracy. The UI advises retaking low-confidence photos.
- **Not jurisdiction-aware.** Recycling acceptance varies by municipality. The disposal text is general guidance, not legal advice.
- **CPU inference.** Fine for a demo; a production deployment would export to TFLite/ONNX or use a GPU.
- **Local storage only.** Uploaded images are kept in `backend/uploads` until you delete the record or clear history.

## Privacy

Images are sent only to the local FastAPI process. There is no external inference call, analytics, or telemetry. The gallery and database live under `backend/`, both git-ignored.

## License and credits

- Code: educational project — reuse with attribution.
- Dataset: **RealWaste**, CC-BY-4.0. Cite the dataset paper if you reuse the trained weights:
  > Mahdi A. RealWaste: A Novel Real-Life Data Set for Landfill Waste Classification Using Deep Learning. *Information* 2023.
- Icons: [lucide-react](https://lucide.dev) (ISC).
- Base model: MobileNetV2, ImageNet weights via Keras Applications.
