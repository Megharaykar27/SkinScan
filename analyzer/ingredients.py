"""Ingredient label checker.

1. parse_list: find the ingredient list inside messy text-reading (OCR) output and split it.
2. match: link each item to the knowledge base, allowing small text-reading mistakes
   ("niacinamid" -> Niacinamide) with RapidFuzz.
3. judge: decide good / neutral / caution / avoid for THIS person's skin profile.
"""
from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path

from rapidfuzz import fuzz, process

DATA = Path(__file__).parent / "data" / "ingredients.json"
STOP_WORDS = re.compile(
    r"\b(directions|how to use|warning|warnings|caution|precautions|for external use|made in|mfd|mfg|"
    r"manufactured|marketed by|best before|exp\b|expiry|batch|net wt|net vol|keep out of reach|storage|"
    r"store in|distributed by|www\.|customer care|dermatologically tested)",
    re.I,
)


@lru_cache(maxsize=1)
def knowledge() -> tuple[list[dict], dict[str, int]]:
    items = json.loads(DATA.read_text(encoding="utf-8"))["ingredients"]
    lookup: dict[str, int] = {}
    for i, it in enumerate(items):
        for key in [it["name"], *it.get("aliases", [])]:
            lookup.setdefault(normalise(key), i)
    return items, lookup


def normalise(s: str) -> str:
    s = s.lower().strip()
    s = s.replace("’", "'").replace("–", "-").replace("—", "-")
    s = re.sub(r"\s+", " ", s)
    return s.strip(" .;:*•·")


def parse_list(text: str) -> list[str]:
    """Pull the ingredient list out of free text and split it into items."""
    t = text.replace("\r", "\n")
    t = re.sub(r"-\s*\n\s*", "", t)  # words broken across lines: "glyce-\nrin"
    m = re.search(r"(ingredients?|ingr[eé]dients?|composition|contains)\s*[:\-.]?", t, re.I)
    if m:
        t = t[m.end():]
    stop = STOP_WORDS.search(t)
    if stop and stop.start() > 20:
        t = t[:stop.start()]
    t = t.replace("\n", " ")
    t = re.sub(r"\[\+/-[^\]]*\]|\(\+/-\)|may contain", ",", t, flags=re.I)  # "may contain" colour lists
    parts = re.split(r"[,;•·|]|\s\.\s|\.\s(?=[A-Z])", t)
    out: list[str] = []
    for p in parts:
        p = re.sub(r"\d+(\.\d+)?\s*%", "", p)  # "niacinamide 10%"
        p = re.sub(r"^[\s\-*.:0-9]+|[\s\-*.:]+$", "", p)
        p = re.sub(r"\s+", " ", p).strip()
        if 2 <= len(p) <= 80 and re.search(r"[a-zA-Z]{2}", p):
            out.append(p)
    return out


def match(item: str) -> tuple[dict | None, int]:
    items, lookup = knowledge()
    key = normalise(item)
    if key in lookup:
        return items[lookup[key]], 100
    candidates = [key]
    # "Aqua (Water)" or "Butyrospermum Parkii (Shea) Butter": try the parts and the version without brackets
    inside = re.findall(r"\(([^)]+)\)", key)
    no_brackets = normalise(re.sub(r"\([^)]*\)", " ", key))
    candidates += [no_brackets, *[normalise(x) for x in inside]]
    for c in candidates:
        if c in lookup:
            return items[lookup[c]], 100
    if len(no_brackets) < 5:
        return None, 0
    # fuzzy: tolerate OCR slips but not different ingredients (short names need near-exact)
    top = process.extract(no_brackets, list(lookup.keys()), scorer=fuzz.ratio, limit=5)
    if top:
        name, score, _ = top[0]
        need = 86 if len(no_brackets) < 9 else 85
        # two DIFFERENT ingredients almost equally close (retinol / retinal): don't guess
        rivals = [s2 for n2, s2, _ in top[1:] if lookup[n2] != lookup[name]]
        ambiguous = bool(rivals) and score - rivals[0] < 4
        if score >= need and not ambiguous and abs(len(name) - len(no_brackets)) <= 4:
            return items[lookup[name]], int(score)
    return None, 0


CONCERN_LABEL = {
    "acne": "breakouts", "oiliness": "oiliness", "redness": "redness", "pigmentation": "dark spots",
    "texture": "rough texture", "dryness": "dryness", "aging": "fine lines", "barrier": "a weak skin barrier",
    "sun": "sun protection",
}


def judge(item: dict, position: int, profile: dict) -> tuple[str, list[str]]:
    """Return (verdict, reasons) for one ingredient and one person."""
    skin_type = profile.get("skin_type") or "normal"
    sensitive = bool(profile.get("sensitive"))
    acne_prone = bool(profile.get("acne_prone")) or "acne" in profile.get("concerns", [])
    pregnant = bool(profile.get("pregnant"))
    flags = set(item.get("flags", []))
    high_up = position < 5  # the first five ingredients are usually the biggest share
    avoid, caution, good = [], [], []

    if "medical_only" in flags:
        caution.append("Strong ingredient: use only on a doctor's advice.")
    if pregnant and "pregnancy_caution" in flags:
        avoid.append("Usually avoided during pregnancy. Check with your doctor.")
    if "fragrance" in flags or "essential_oil" in flags:
        (avoid if sensitive else caution).append(
            "Fragrance is a common cause of irritation" + (" for sensitive skin." if sensitive else "."))
    elif "allergen" in flags:
        (avoid if sensitive else caution).append("Known to cause allergies in some people.")
    if "drying_alcohol" in flags:
        if skin_type == "dry" or sensitive:
            (avoid if high_up else caution).append("Drying alcohol can strip dry or sensitive skin.")
        elif high_up:
            caution.append("Drying alcohol high on the list.")
    if "harsh_surfactant" in flags:
        (avoid if (skin_type == "dry" or sensitive) else caution).append("Harsh foaming cleanser that can strip the skin.")
    comedo = item.get("comedogenic")
    if comedo is not None and comedo >= 3:
        if acne_prone or skin_type == "oily":
            avoid.append(f"May clog pores (rated {comedo}/5) on oily or acne-prone skin.")
        elif comedo >= 4:
            caution.append(f"May clog pores for some people (rated {comedo}/5).")
    if "retinoid" in flags or "exfoliant" in flags:
        if sensitive:
            caution.append("Active ingredient: introduce slowly on sensitive skin.")
    if "irritant_some" in flags and sensitive and not avoid:
        caution.append("Can irritate sensitive skin.")
    if "photosensitizing" in flags and ("essential_oil" in flags or sensitive):
        caution.append("Makes skin more sun-sensitive: wear sunscreen.")

    concerns = set(profile.get("concerns", [])) | ({"dryness"} if skin_type == "dry" else set()) \
        | ({"oiliness"} if skin_type == "oily" else set()) | ({"acne"} if acne_prone else set())
    if concerns:
        helps = [c for c in item.get("good_for", []) if c in concerns]
        if helps:
            good.append("Helps with " + ", ".join(CONCERN_LABEL[c] for c in helps) + ".")
    elif item.get("good_for"):  # no profile yet: say what it is good for in general
        good.append("Good for " + ", ".join(CONCERN_LABEL[c] for c in item["good_for"][:3]) + ".")

    if avoid:
        return "avoid", avoid + caution
    if caution:
        return "caution", caution + good
    if good:
        return "good", good
    return "neutral", []


def analyze_text(text: str, profile: dict | None = None) -> dict:
    profile = profile or {}
    raw = parse_list(text)
    if not raw:
        return {"items": [], "summary": {"found": 0, "matched": 0, "score": None,
                                         "headline": "We couldn't find an ingredient list in that text."}}
    seen, rows = set(), []
    for i, part in enumerate(raw):
        item, conf = match(part)
        if item and item["name"] in seen:
            continue
        verdict, reasons = judge(item, i, profile) if item else ("unknown", [])
        if item:
            seen.add(item["name"])
        rows.append({
            "position": i + 1, "text": part,
            "name": item["name"] if item else part,
            "matched": bool(item), "confidence": conf,
            "verdict": verdict, "reasons": reasons,
            "functions": item["functions"] if item else [],
            "comedogenic": item.get("comedogenic") if item else None,
            "flags": item.get("flags", []) if item else [],
            "note": item.get("note") if item else "Not in our database yet.",
        })

    counts = {v: sum(r["verdict"] == v for r in rows) for v in ("good", "neutral", "caution", "avoid", "unknown")}
    # score: start at 100, lose more for problems near the top of the list
    score = 100.0
    for r in rows:
        weight = 1.0 if r["position"] <= 5 else 0.6 if r["position"] <= 12 else 0.35
        score -= {"avoid": 22, "caution": 7}.get(r["verdict"], 0) * weight
        score += {"good": 3}.get(r["verdict"], 0) * weight
    # good ingredients can't outweigh a real problem: cap the score when something should be avoided
    if counts["avoid"]:
        score = min(score, 68 - 8 * (counts["avoid"] - 1))
    elif counts["caution"]:
        score = min(score, 90 - 3 * (counts["caution"] - 1))
    score = max(0, min(100, round(score)))
    if counts["avoid"]:
        headline = f"{counts['avoid']} ingredient{'s' if counts['avoid'] > 1 else ''} to avoid for your skin."
    elif counts["caution"]:
        headline = f"Mostly fine, with {counts['caution']} to watch."
    else:
        headline = "Looks like a good match for your skin."
    stars = [r["name"] for r in rows if r["verdict"] == "good"][:5]
    return {"items": rows, "summary": {
        "found": len(rows), "matched": sum(r["matched"] for r in rows), "score": score,
        "verdict": "avoid" if score < 50 or counts["avoid"] >= 2 else "caution" if score < 75 or counts["avoid"] else "good",
        "headline": headline, "highlights": stars, "counts": counts,
        "fragrance_free": not any({"fragrance", "essential_oil"} & set(r["flags"]) for r in rows),
    }}
