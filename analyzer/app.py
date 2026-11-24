"""SkinScan analysis engine (FastAPI).

Run:  python -m uvicorn app:app --port 8001
Docs: http://localhost:8001/docs  (FastAPI makes interactive API docs automatically)

The Node server is the only caller; the browser never talks to this service directly.
"""
from __future__ import annotations

import json

import cv2
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field

import ingredients
import skin

app = FastAPI(title="SkinScan analyzer", version="1.0.0")
MAX_BYTES = 12 * 1024 * 1024


class Profile(BaseModel):
    skin_type: str | None = None          # oily | dry | combination | normal
    sensitive: bool = False
    acne_prone: bool = False
    pregnant: bool = False
    concerns: list[str] = Field(default_factory=list)


class LabelIn(BaseModel):
    text: str = Field(max_length=20_000)
    profile: Profile = Field(default_factory=Profile)


class Product(BaseModel):
    id: str
    ingredients_text: str = ""


class ProductsIn(BaseModel):
    products: list[Product] = Field(max_length=60)
    profile: Profile = Field(default_factory=Profile)


@app.get("/health")
def health():
    items, _ = ingredients.knowledge()
    return {"ok": True, "opencv": cv2.__version__, "ingredients": len(items)}


@app.post("/analyze")
async def analyze(
    image: UploadFile = File(...),
    landmarks: str | None = Form(None),  # JSON: [[x, y] * 68] from face-api.js in the browser
    width: float | None = Form(None),     # size of the image the landmarks were found on
    height: float | None = Form(None),
):
    data = await image.read()
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "Image is too large (max 12 MB).")
    pts = None
    if landmarks:
        try:
            pts = json.loads(landmarks)
        except json.JSONDecodeError:
            raise HTTPException(400, "landmarks must be JSON")
    size = (width, height) if pts and width and height else None
    try:
        return skin.analyze(data, landmarks68=pts, landmarks_size=size)
    except skin.AnalysisError as e:
        raise HTTPException(422, str(e))


@app.post("/ingredients/analyze")
def analyze_label(body: LabelIn):
    return ingredients.analyze_text(body.text, body.profile.model_dump())


@app.post("/ingredients/check")
def check_products(body: ProductsIn):
    """Score many products at once (used to rank product suggestions)."""
    prof = body.profile.model_dump()
    out = []
    for p in body.products:
        r = ingredients.analyze_text("Ingredients: " + p.ingredients_text, prof) if p.ingredients_text.strip() else None
        if not r or not r["items"]:
            out.append({"id": p.id, "score": None, "verdict": "unknown", "avoid": [], "highlights": []})
            continue
        out.append({
            "id": p.id, "score": r["summary"]["score"], "verdict": r["summary"]["verdict"],
            "avoid": [x["name"] for x in r["items"] if x["verdict"] == "avoid"][:4],
            "highlights": r["summary"]["highlights"][:4],
            "fragrance_free": r["summary"]["fragrance_free"],
        })
    return {"results": out}
