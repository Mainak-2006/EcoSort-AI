"""The disposal recommendation engine.

Content is static, human-written domain guidance keyed by the predicted
category. It is deliberately separate from the model so recommendations can be
reviewed, localised, or corrected without retraining anything.
"""

from __future__ import annotations

from typing import Any

from ml.preprocess import CATEGORIES

RECOMMENDATIONS: dict[str, dict[str, Any]] = {
    "Biodegradable": {
        "category": "Biodegradable",
        "tagline": "Food scraps and plant waste that can return to soil",
        "bin_label": "Compost / green bin",
        "examples": ["Fruit and vegetable peels", "Food scraps", "Leaves and garden clippings", "Untreated paper"],
        "steps": [
            "Remove stickers, rubber bands, and any plastic packaging.",
            "Place the waste in your compost bin or the green/organic collection in your area.",
            "No collection? Compost at home: alternate food scraps with dry leaves or shredded cardboard.",
            "For meat, dairy, and oily food, prefer municipal organics collection over an open home compost.",
        ],
        "impact": (
            "Organic waste buried in landfill decomposes without oxygen and releases methane — "
            "a greenhouse gas far more potent than CO₂ over the short term. Composting keeps that "
            "carbon cycling through soil instead, and turns waste into fertilizer you would otherwise buy."
        ),
        "tips": [
            "Chop large pieces smaller so the pile breaks down faster.",
            "Balance 'greens' (food scraps) with 'browns' (dry leaves, cardboard).",
            "Coffee grounds, eggshells, and fruit peels are ideal compost inputs.",
            "Use the finished compost on plants instead of chemical fertilizer.",
        ],
        "avoid": [
            "Don't seal compostable waste in a plastic bag — it will not break down.",
            "Don't compost glossy, plastic-coated, or greasy paper.",
        ],
        "confidence_note": "Confirm there is no plastic film or sticker attached before composting.",
    },
    "Recyclable": {
        "category": "Recyclable",
        "tagline": "Clean bottles, cans, cardboard, and rigid packaging",
        "bin_label": "Recycling bin",
        "examples": ["Plastic bottles", "Glass bottles and jars", "Metal cans", "Cardboard and paper"],
        "steps": [
            "Empty and rinse the item — food residue can contaminate an entire batch.",
            "Remove non-recyclable parts such as straws, pumps, and plastic film.",
            "Flatten cardboard and bottles to save space in the bin.",
            "Place items loose in the recycling bin — never inside a plastic bag.",
        ],
        "impact": (
            "Recycled aluminium needs roughly 95% less energy than producing it from raw ore, and "
            "recycled plastic avoids new fossil feedstock. The loop only closes when material is "
            "clean and sorted, so rinsing matters more than people expect."
        ),
        "tips": [
            "Check your municipal guide — accepted plastics differ by city.",
            "Bottle caps are usually recyclable when screwed back on.",
            "Cardboard must be dry; wet or greasy cardboard is not recyclable.",
            "Black plastic is often missed by automated sorting machines.",
        ],
        "avoid": [
            "Don't recycle greasy pizza boxes — compost the clean half instead.",
            "Don't put recyclables in plastic bags; facilities treat bags as contamination.",
            "Don't put batteries, sharps, or e-waste in the recycling bin.",
        ],
        "confidence_note": "Rinse and check the resin code if the item is dirty or multi-material.",
    },
    "Non-Recyclable": {
        "category": "Non-Recyclable",
        "tagline": "Residual waste that needs safe, responsible disposal",
        "bin_label": "General / residual waste",
        "examples": ["Contaminated plastic", "Sanitary waste", "Thermocol", "Mixed-material packaging"],
        "steps": [
            "Bag the waste securely so it does not scatter or leak.",
            "Dispose of it in the general/residual waste bin.",
            "Take batteries, e-waste, medical, and chemical waste to a designated drop-off point.",
            "Wash your hands after handling sanitary or contaminated waste.",
        ],
        "impact": (
            "Residual waste goes to landfill or incineration, so the material and the energy used to "
            "make it are lost. Because it cannot be recovered, the biggest win is reducing single-use "
            "items and choosing refillable or recyclable alternatives next time."
        ),
        "tips": [
            "Swap single-use items for reusables where practical.",
            "Ask your local government about special collection for bulky or hazardous items.",
            "Look for refill or take-back programs for difficult packaging.",
        ],
        "avoid": [
            "Don't burn plastic or sanitary waste — it releases toxic smoke.",
            "Don't mix hazardous items into general waste.",
        ],
        "confidence_note": "If this is a battery, chemical, or medical item, use a hazardous-waste drop-off.",
    },
}


def confidence_band(confidence: float) -> tuple[str, str]:
    """Return (label, advisory) for a softmax confidence score."""
    if confidence >= 0.85:
        return "High confidence", "The model is confident in this classification. Still glance at the item before sorting."
    if confidence >= 0.65:
        return (
            "Moderate confidence",
            "The model is fairly sure, but check the item yourself — mixed or dirty items are easy to confuse.",
        )
    return (
        "Low confidence",
        "Treat this as a guess. Re-shoot with one item, good light, and a plain background, or sort manually.",
    )


def get_recommendation(category: str) -> dict[str, Any]:
    if category not in RECOMMENDATIONS:
        raise KeyError(f"Unknown category: {category}")
    return RECOMMENDATIONS[category]


def all_categories_meta() -> list[dict[str, Any]]:
    return [
        {
            "name": name,
            "tagline": RECOMMENDATIONS[name]["tagline"],
            "bin_label": RECOMMENDATIONS[name]["bin_label"],
            "examples": RECOMMENDATIONS[name]["examples"],
        }
        for name in CATEGORIES
    ]
