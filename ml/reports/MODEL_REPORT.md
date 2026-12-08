# EcoSort AI — Model Evaluation Report

Generated: 2026-12-08T15:46:27+00:00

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
| Plastic | Recyclable | 921 |
| Metal | Recyclable | 790 |
| Paper | Recyclable | 500 |
| Miscellaneous Trash | Non-Recyclable | 495 |
| Cardboard | Recyclable | 461 |
| Vegetation | Biodegradable | 436 |
| Glass | Recyclable | 420 |
| Food Organics | Biodegradable | 411 |
| Textile Trash | Non-Recyclable | 318 |

| Split | Images |
|---|---|
| Train | 3326 |
| Validation | 713 |
| Test | 713 |
| **Total** | **4752** |

**Split integrity:** RealWaste was captured as sequences of the same physical
item, so a plain random split leaks duplicates across train/test and inflates
accuracy. Images were grouped by a 64-bit dHash perceptual hash (Hamming
distance ≤ 6) and whole groups were assigned to a split, stratified per class.
This is a stricter split than most published RealWaste baselines use.

## 2. Model

| Item | Value |
|---|---|
| Architecture | MobileNetV2 (ImageNet weights) + GAP + Dense(128) + Dropout + Dense(3, softmax) |
| Input | 224×224×3, pixels scaled to [-1, 1] |
| Phase 1 | Frozen base, Adam lr=1e-3, 5 epochs |
| Phase 2 | Top 26 base layers fine-tuned, Adam lr=2e-5, 5 epochs |
| Batch size | 32 |
| Class imbalance | Balanced class weights (train distribution: {'Recyclable': 2164, 'Non-Recyclable': 569, 'Biodegradable': 593}) |
| Augmentation | Random crop, horizontal flip, brightness, contrast, saturation |
| Selection metric | Best validation accuracy (EarlyStopping, patience 3) |
| Training time | 19.7 minutes on 16 CPU cores (no GPU) |

## 3. Held-out test results

| Metric | Value |
|---|---|
| Accuracy | **0.9439** |
| Macro precision | 0.9167 |
| Macro recall | 0.9352 |
| Macro F1 | 0.9257 |
| Weighted F1 | 0.9443 |
| Mean top-1 confidence | 0.9648 |

| Category | Precision | Recall | F1 | Support |
|---|---|---|---|---|
| Biodegradable | 0.940 | 0.984 | 0.962 | 127 |
| Recyclable | 0.976 | 0.953 | 0.964 | 464 |
| Non-Recyclable | 0.835 | 0.869 | 0.851 | 122 |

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
