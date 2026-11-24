from pathlib import Path

from fastapi.testclient import TestClient

from app import app

client = TestClient(app)
FACE = (Path(__file__).parent / "fixtures" / "face_a.jpg").read_bytes()


def test_health():
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["ingredients"] >= 150


def test_analyze_photo():
    r = client.post("/analyze", files={"image": ("f.jpg", FACE, "image/jpeg")})
    assert r.status_code == 200
    body = r.json()
    assert "skin_score" in body and "heatmaps" in body


def test_analyze_bad_image_is_422_with_message():
    r = client.post("/analyze", files={"image": ("f.jpg", b"nope", "image/jpeg")})
    assert r.status_code == 422 and "image" in r.json()["detail"]


def test_bad_landmarks_json_is_400():
    r = client.post("/analyze", files={"image": ("f.jpg", FACE, "image/jpeg")}, data={"landmarks": "{oops"})
    assert r.status_code == 400


def test_label_endpoint():
    r = client.post("/ingredients/analyze", json={"text": "Ingredients: Water, Parfum", "profile": {"sensitive": True}})
    assert r.status_code == 200 and r.json()["items"][1]["verdict"] == "avoid"


def test_products_check():
    r = client.post("/ingredients/check", json={"products": [
        {"id": "1", "ingredients_text": "Water, Niacinamide, Zinc PCA"},
        {"id": "2", "ingredients_text": "Water, Coconut Oil, Parfum"},
        {"id": "3", "ingredients_text": ""}],
        "profile": {"skin_type": "oily", "sensitive": True, "concerns": ["acne"]}})
    res = {x["id"]: x for x in r.json()["results"]}
    assert res["1"]["score"] > res["2"]["score"]
    assert "Coconut Oil" in res["2"]["avoid"]
    assert res["3"]["verdict"] == "unknown"
