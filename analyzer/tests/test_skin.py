"""Tests for the skin analyzer.

Most are "metamorphic" tests: we take a real face, digitally add one problem
(a red flush, shine, dark spots, rough texture or red bumps) and check that the
matching score goes up while the photo is otherwise the same.
"""
from pathlib import Path

import cv2
import numpy as np
import pytest

import skin

FIX = Path(__file__).parent / "fixtures"
FACES = sorted(FIX.glob("face_*.jpg"))
rng = np.random.default_rng(7)


def read(name="face_a.jpg"):
    return (FIX / name).read_bytes()


def encode(img):
    return cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 95])[1].tobytes()


def zone_mask(result, zone, shape, shrink=0.75):
    poly = np.array(result["zones"][zone]["polygon"], np.float32)
    c = poly.mean(0)
    poly = c + (poly - c) * shrink
    m = np.zeros(shape[:2], np.uint8)
    cv2.fillPoly(m, [np.round(poly).astype(np.int32)], 1)
    return m.astype(bool), poly


def base():
    data = read()
    img = skin.load_image(data)
    return img, skin.analyze(data, heatmaps=False)


def test_returns_all_parts():
    r = skin.analyze(read())
    assert set(r["overall"]) == set(skin.METRICS)
    assert set(r["zones"]) == set(skin.ZONES)
    assert set(r["heatmaps"]) == set(skin.METRICS)
    assert 0 <= r["skin_score"] <= 100
    assert r["skin_type_guess"] in {"oily", "combination", "dry", "normal"}


@pytest.mark.parametrize("path", FACES, ids=lambda p: p.stem)
def test_clear_skin_scores_low_for_every_skin_tone(path):
    # retouched studio photos of four people with light to deep skin tones. Colour-based
    # measures must not penalise skin tone: clear skin stays low for everyone.
    r = skin.analyze(path.read_bytes(), heatmaps=False)
    assert r["skin_score"] >= 70
    for k in ("redness", "spots", "blemishes", "texture", "dark_circles"):
        assert r["overall"][k] < 50, (k, r["overall"])


def test_visibly_glossy_face_has_the_most_shine():
    # face_c has a dewy, glossy finish in the photo; the others are matte
    oil = {p.stem: skin.analyze(p.read_bytes(), heatmaps=False)["overall"]["oiliness"] for p in FACES}
    assert max(oil, key=oil.get) == "face_c", oil


def test_redness_goes_up_with_a_red_flush():
    img, r0 = base()
    out = img.astype(np.float32)
    for z in ("left_cheek", "right_cheek"):
        m, _ = zone_mask(r0, z, img.shape)
        soft = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 6)[..., None]
        out = out * (1 - 0.45 * soft) + np.array([70, 60, 215], np.float32) * 0.45 * soft  # BGR red
    r1 = skin.analyze(encode(np.clip(out, 0, 255).astype(np.uint8)), heatmaps=False)
    assert r1["overall"]["redness"] > r0["overall"]["redness"] + 15


def test_oiliness_goes_up_with_shine():
    img, r0 = base()
    out = img.copy()
    _, poly = zone_mask(r0, "forehead", img.shape, 0.7)
    _, poly2 = zone_mask(r0, "nose", img.shape, 0.6)
    for p in list(poly) + list(poly2) + [poly.mean(0)]:
        cv2.circle(out, tuple(int(v) for v in p), 9, (250, 250, 252), -1)
    out = cv2.GaussianBlur(out, (5, 5), 0)
    r1 = skin.analyze(encode(out), heatmaps=False)
    assert r1["overall"]["oiliness"] > r0["overall"]["oiliness"] + 10


def test_spots_go_up_with_dark_spots():
    img, r0 = base()
    out = img.copy()
    for z in ("left_cheek", "right_cheek", "forehead"):
        m, _ = zone_mask(r0, z, img.shape, 0.6)
        ys, xs = np.nonzero(m)
        for i in rng.choice(len(xs), 4, replace=False):
            cv2.circle(out, (int(xs[i]), int(ys[i])), 5, (60, 85, 125), -1)  # brown dots
    out = cv2.GaussianBlur(out, (3, 3), 0)
    r1 = skin.analyze(encode(out), heatmaps=False)
    assert r1["overall"]["spots"] > r0["overall"]["spots"] + 15


def test_blemishes_go_up_with_red_bumps():
    img, r0 = base()
    out = img.copy()
    for z in ("left_cheek", "right_cheek", "chin"):
        m, _ = zone_mask(r0, z, img.shape, 0.6)
        ys, xs = np.nonzero(m)
        for i in rng.choice(len(xs), 4, replace=False):
            cv2.circle(out, (int(xs[i]), int(ys[i])), 5, (95, 95, 205), -1)  # red bumps
    out = cv2.GaussianBlur(out, (3, 3), 0)
    r1 = skin.analyze(encode(out), heatmaps=False)
    assert r1["overall"]["blemishes"] > r0["overall"]["blemishes"] + 15


def test_texture_goes_up_with_rough_skin():
    img, r0 = base()
    noise = rng.normal(0, 9, img.shape[:2]).astype(np.float32)
    noise = cv2.GaussianBlur(noise, (0, 0), 1.2)[..., None]
    out = np.clip(img.astype(np.float32) + noise * 2.2, 0, 255).astype(np.uint8)
    r1 = skin.analyze(encode(out), heatmaps=False)
    assert r1["overall"]["texture"] > r0["overall"]["texture"] + 15


def test_light_camera_noise_is_not_called_rough_skin():
    img, r0 = base()
    noise = rng.normal(0, 2.0, img.shape).astype(np.float32)
    out = np.clip(img.astype(np.float32) + noise, 0, 255).astype(np.uint8)
    r1 = skin.analyze(encode(out), heatmaps=False)
    assert r1["overall"]["texture"] < 30


def test_slightly_darker_photo_gives_similar_scores():
    img, r0 = base()
    darker = np.clip(img.astype(np.float32) * 0.82, 0, 255).astype(np.uint8)
    r1 = skin.analyze(encode(darker), heatmaps=False)
    for k in skin.METRICS:
        assert abs(r1["overall"][k] - r0["overall"][k]) < 15, k


def test_photo_size_does_not_matter_much():
    img, r0 = base()
    small = cv2.resize(img, None, fx=0.6, fy=0.6, interpolation=cv2.INTER_AREA)
    r1 = skin.analyze(encode(small), heatmaps=False)
    for k in skin.METRICS:
        assert abs(r1["overall"][k] - r0["overall"][k]) < 15, k


def test_no_face_is_a_friendly_error():
    blank = np.full((400, 400, 3), 235, np.uint8)
    with pytest.raises(skin.AnalysisError, match="No face"):
        skin.analyze(encode(blank))


def test_not_an_image_is_a_friendly_error():
    with pytest.raises(skin.AnalysisError):
        skin.analyze(b"definitely not a jpeg")


def test_browser_landmarks_are_used_and_scaled():
    data = read()
    r5 = skin.analyze(data, heatmaps=False)
    # fake 68 points from the 5-point zones' geometry is overkill: use a simple synthetic layout
    img = skin.load_image(data)
    face = skin.detect_face(img)
    el, er, n, ml, mr = face.five
    d = np.linalg.norm(er - el)
    pts = np.zeros((68, 2), np.float32)
    c = (el + er) / 2
    jaw_t = np.linspace(-1, 1, 17)
    pts[0:17] = np.stack([c[0] + jaw_t * d * 1.05, c[1] + d * (0.15 + 1.25 * (1 - jaw_t ** 2) ** 0.5)], 1)
    pts[17:22] = np.stack([np.linspace(el[0] - 0.4 * d, el[0] + 0.3 * d, 5), np.full(5, c[1] - 0.35 * d)], 1)
    pts[22:27] = np.stack([np.linspace(er[0] - 0.3 * d, er[0] + 0.4 * d, 5), np.full(5, c[1] - 0.35 * d)], 1)
    pts[27:31] = np.stack([np.full(4, n[0]), np.linspace(c[1], n[1], 4)], 1)
    pts[31:36] = np.stack([np.linspace(n[0] - 0.25 * d, n[0] + 0.25 * d, 5), np.full(5, n[1] + 0.12 * d)], 1)
    for i, e in ((36, el), (42, er)):
        ang = np.linspace(0, 2 * np.pi, 7)[:6]
        pts[i:i + 6] = e + np.stack([np.cos(ang) * 0.22 * d, np.sin(ang) * 0.08 * d], 1)
    mouth = np.stack([np.linspace(ml[0], mr[0], 20), np.full(20, (ml[1] + mr[1]) / 2)], 1)
    pts[48:68] = mouth
    pts[48], pts[54] = ml, mr
    # send them as if the browser saw a half-size image
    h, w = img.shape[:2]
    r68 = skin.analyze(data, landmarks68=(pts / 2).tolist(), landmarks_size=(w / 2, h / 2), heatmaps=False)
    assert r68["quality"]["landmarks"].startswith("68")
    assert abs(r68["skin_score"] - r5["skin_score"]) < 20


@pytest.mark.parametrize("name", "abcd")
def test_browser_68_point_map_agrees_with_server_5_point_map(name):
    # landmarks captured from face-api.js in a real browser for each fixture photo
    import json
    lm = json.loads((FIX / f"landmarks_{name}.json").read_text())
    data = (FIX / f"face_{name}.jpg").read_bytes()
    r68 = skin.analyze(data, landmarks68=lm["lm"], landmarks_size=(lm["w"], lm["h"]), heatmaps=False)
    r5 = skin.analyze(data, heatmaps=False)
    assert r68["quality"]["landmarks"].startswith("68")
    assert abs(r68["skin_score"] - r5["skin_score"]) <= 12, (r68["overall"], r5["overall"])
    for k in ("redness", "spots", "blemishes", "texture"):
        assert r68["overall"][k] < 50, (k, r68["overall"])


def _face(five, box):
    return skin.Face(None, np.array(five, np.float32), box, 1)


def test_side_view_is_refused():
    # real side-view photo geometry: nose far off the eye midline, eyes close together
    side = _face([[191, 48], [265, 38], [199, 89], [215, 156], [271, 149]], (132, 0, 298, 254))
    with pytest.raises(skin.AnalysisError, match="face the camera"):
        skin.check_pose(side, 572, 379)


def test_face_cut_off_at_the_edge_is_refused():
    img = skin.load_image(read())
    h, w = img.shape[:2]
    face = skin.detect_face(img)
    top = int(face.five[:2, 1].min() + 10)  # crop just below the eyes
    cropped = encode(img[top:, :])
    with pytest.raises(skin.AnalysisError):
        skin.analyze(cropped)


@pytest.mark.parametrize("path", FACES, ids=lambda p: p.stem)
def test_front_facing_photos_pass_the_pose_check(path):
    img = skin.load_image(path.read_bytes())
    skin.check_pose(skin.detect_face(img), img.shape[1], img.shape[0])


def test_freckles_are_found_and_named_without_inflating_texture():
    img, r0 = base()
    out = img.copy()
    for z in ("left_cheek", "right_cheek", "nose", "forehead"):
        m, _ = zone_mask(r0, z, img.shape, 0.7)
        ys, xs = np.nonzero(m)
        for i in rng.choice(len(xs), 18 if z != "nose" else 8, replace=False):
            cv2.circle(out, (int(xs[i]), int(ys[i])), 2, (95, 125, 170), -1)  # small light-brown dots
    r1 = skin.analyze(encode(cv2.GaussianBlur(out, (3, 3), 0)), heatmaps=False)
    kinds = {f["type"]: f for f in r1["findings"]}
    assert "freckles" in kinds and kinds["freckles"]["count"] >= 30, r1["findings"]
    assert r1["overall"]["spots"] > r0["overall"]["spots"] + 25
    assert r1["overall"]["texture"] < 35


def test_dark_circles_go_up_when_under_eyes_are_darker():
    img, r0 = base()
    out = img.astype(np.float32)
    m = np.zeros(img.shape[:2], np.uint8)
    for poly in r0["under_eyes"]["polygons"]:
        cv2.fillPoly(m, [np.round(np.array(poly)).astype(np.int32)], 1)
    soft = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 4)[..., None]
    out = out * (1 - 0.28 * soft) + np.array([90, 60, 70], np.float32) * 0.28 * soft  # darker, slightly purple
    r1 = skin.analyze(encode(np.clip(out, 0, 255).astype(np.uint8)), heatmaps=False)
    assert r1["overall"]["dark_circles"] > r0["overall"]["dark_circles"] + 20
    assert r1["under_eyes"]["tone"] is not None


@pytest.mark.parametrize("path", FACES, ids=lambda p: p.stem)
def test_clear_faces_have_no_alarming_findings(path):
    r = skin.analyze(path.read_bytes(), heatmaps=False)
    assert all(f["level"] in ("clear", "mild") or f["type"] == "shine" for f in r["findings"]), r["findings"]
    assert not any(f["type"] in ("freckles", "breakouts", "dark_marks") for f in r["findings"]), r["findings"]
