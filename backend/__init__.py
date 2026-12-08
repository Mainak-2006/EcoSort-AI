"""EcoSort AI backend package.

Ensures the project root is importable so `ml.preprocess` (the shared
preprocessing contract between training and serving) can be imported no matter
where uvicorn is launched from.
"""

from __future__ import annotations

import sys
from pathlib import Path

_PROJECT_ROOT = str(Path(__file__).resolve().parent.parent)
if _PROJECT_ROOT not in sys.path:
    sys.path.insert(0, _PROJECT_ROOT)
