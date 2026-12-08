"""Download the RealWaste dataset from Hugging Face into dataset/realwaste_raw/.

    python ml/download_data.py

RealWaste: 4,752 images across 9 material classes, CC-BY-4.0.
https://huggingface.co/datasets/shahzaibvohra/realwaste
"""

from __future__ import annotations

import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DEFAULT_DEST = ROOT.parent / "dataset" / "realwaste_raw"


def main() -> None:
    parser = argparse.ArgumentParser(description="Download the RealWaste dataset")
    parser.add_argument("--dest", type=Path, default=DEFAULT_DEST)
    parser.add_argument("--repo", default="shahzaibvohra/realwaste")
    args = parser.parse_args()

    from huggingface_hub import snapshot_download

    args.dest.mkdir(parents=True, exist_ok=True)
    path = snapshot_download(
        repo_id=args.repo,
        repo_type="dataset",
        local_dir=args.dest,
        allow_patterns=["*.jpg", "*.jpeg", "*.png"],
        max_workers=16,
    )
    images = [p for p in Path(path).iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png"}]
    print(f"Downloaded {len(images)} images to {path}")


if __name__ == "__main__":
    main()
