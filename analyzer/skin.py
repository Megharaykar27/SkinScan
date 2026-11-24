"""Skin analysis with classic computer vision (OpenCV + NumPy).

Pipeline
1. Find the face: 68 landmarks from the browser (face-api.js) when sent,
   otherwise OpenCV's YuNet detector (5 landmarks).
2. Rescale so the eye distance is always 140 px. Every measurement then works
   at the same scale whatever the camera resolution.
3. Build five zones (forehead, nose, both cheeks, chin) and a skin mask.
4. Measure five things per zone, mostly RELATIVE to the person's own skin, so
   that skin tone does not change the score:
     redness    - redder hue than the face's own median, plus overall hue angle
     oiliness   - bright, low-colour specular highlights (shine)
     spots      - small patches darker than the surrounding skin
     texture    - fine high-frequency detail (bumps, enlarged pores)
     blemishes  - small, raised-looking red patches
5. Return 0-100 scores (higher = more visible), heatmaps and photo-quality hints.

These are cosmetic estimates from one photo. Lighting and camera matter, so the
numbers are best used to follow trends over time, not as a diagnosis.
"""
from __future__ import annotations

import base64
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np

MODEL = Path(__file__).parent / "models" / "face_detection_yunet_2023mar.onnx"
EYE_DIST = 140.0  # working scale: pixels between the eye centres
METRICS = ("redness", "oiliness", "spots", "texture", "blemishes", "dark_circles")
ZONE_METRICS = METRICS[:5]  # dark circles are measured under the eyes, not in the five zones
ZONES = ("forehead", "nose", "left_cheek", "right_cheek", "chin")
WEIGHTS = {"redness": 0.21, "oiliness": 0.17, "spots": 0.20, "texture": 0.15, "blemishes": 0.21, "dark_circles": 0.06}


class AnalysisError(Exception):
    """A problem with the photo that the user can fix (no face, too small...)."""


@dataclass
class Face:
    landmarks68: np.ndarray | None  # (68, 2) in image pixels
    five: np.ndarray                 # (5, 2): image-left eye, image-right eye, nose, mouth-left, mouth-right
    box: tuple[int, int, int, int]
    faces_found: int


# ---------------------------------------------------------------- loading
def load_image(data: bytes, max_side: int = 1280) -> np.ndarray:
    arr = np.frombuffer(data, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise AnalysisError("That file is not an image we can read.")
    h, w = img.shape[:2]
    s = max_side / max(h, w)
    if s < 1:
        img = cv2.resize(img, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA)
    return img


_detector_cache: dict[tuple[int, int], cv2.FaceDetectorYN] = {}


def detect_face(img: np.ndarray, landmarks68: list | None = None) -> Face:
    h, w = img.shape[:2]
    if landmarks68 is not None:
        pts = np.asarray(landmarks68, dtype=np.float32)
        if pts.shape != (68, 2):
            raise AnalysisError("Landmarks must be 68 [x, y] points.")
        eye_l, eye_r = pts[36:42].mean(0), pts[42:48].mean(0)
        five = np.array([eye_l, eye_r, pts[30], pts[48], pts[54]], np.float32)
        x0, y0 = pts.min(0)
        x1, y1 = pts.max(0)
        return Face(pts, five, (int(x0), int(y0), int(x1 - x0), int(y1 - y0)), 1)

    key = (w, h)
    if key not in _detector_cache:
        _detector_cache[key] = cv2.FaceDetectorYN.create(str(MODEL), "", key, 0.6, 0.3, 5)
    _, faces = _detector_cache[key].detect(img)
    if faces is None or len(faces) == 0:
        raise AnalysisError("No face found. Face the camera in good light and try again.")
    f = max(faces, key=lambda r: r[2] * r[3])
    pts = f[4:14].reshape(5, 2).astype(np.float32)
    # YuNet order: right eye, left eye (the person's), nose, right mouth, left mouth.
    # Sort the pairs by x so index 0 is always the eye on the image's left.
    eyes = sorted(pts[0:2].tolist(), key=lambda p: p[0])
    mouth = sorted(pts[3:5].tolist(), key=lambda p: p[0])
    five = np.array([eyes[0], eyes[1], pts[2], mouth[0], mouth[1]], np.float32)
    return Face(None, five, tuple(int(v) for v in f[:4]), len(faces))


def check_pose(face: Face, width: int, height: int) -> None:
    """Refuse photos we can't measure fairly, instead of returning misleading scores.
    Measured on front-facing photos: nose offset <= 0.09 and eye/face width ~0.45.
    A side view scored 0.47 and 0.25."""
    el, er, n, ml, mr = face.five
    d = float(np.linalg.norm(er - el))
    along = (er - el) / (d + 1e-6)
    nose_offset = abs(float(np.dot(n - (el + er) / 2, along))) / (d + 1e-6)
    bx, by, bw, bh = face.box
    margin = 0.04 * bh
    cut = bx < -margin or by < -margin or bx + bw > width + margin or by + bh > height + margin
    eyes_at_edge = min(el[1], er[1]) < 0.02 * height or min(el[0], er[0]) < 0.01 * width or max(el[0], er[0]) > 0.99 * width
    if cut or eyes_at_edge:
        raise AnalysisError("Your whole face needs to be in the photo, from forehead to chin. Step back a little and try again.")
    if nose_offset > 0.25 or d / max(bw, 1) < 0.33:
        raise AnalysisError("Please face the camera straight on. Side or turned views can't be measured accurately, "
                            "because the cheeks and forehead are hidden or squashed.")


# ---------------------------------------------------------------- zones
def _zones_from_68(p: np.ndarray, d: float) -> dict[str, np.ndarray]:
    up = p[27] - p[8]
    up = up / (np.linalg.norm(up) + 1e-6)
    down = -up
    # inner part of the brows only: the outer ends sit near the temples and hair
    brows = p[18:26]
    mid = brows.mean(0)
    top = mid + (brows - mid) * 0.85 + up * 0.62 * d  # taper towards the hairline
    forehead = np.vstack([brows + up * 0.12 * d, top[::-1]])
    side = (p[42] - p[39]) / (np.linalg.norm(p[42] - p[39]) + 1e-6)
    tip = p[30]
    nose = np.array([p[27] + down * 0.1 * d, tip + side * 0.17 * d, tip + down * 0.02 * d, tip - side * 0.17 * d])
    inset = side * 0.14 * d  # keep cheeks away from the jaw edge, ears and hair
    lc = np.array([p[1] + inset, p[41] + down * 0.16 * d, p[40] + down * 0.16 * d, p[31] - side * 0.1 * d,
                   p[48] - side * 0.08 * d + up * 0.06 * d, p[4] + inset, p[3] + inset, p[2] + inset])
    rc = np.array([p[15] - inset, p[46] + down * 0.16 * d, p[47] + down * 0.16 * d, p[35] + side * 0.1 * d,
                   p[54] + side * 0.08 * d + up * 0.06 * d, p[12] - inset, p[13] - inset, p[14] - inset])
    chin = np.array([p[59] + down * 0.18 * d, p[57] + down * 0.18 * d, p[55] + down * 0.18 * d,
                     p[10] + up * 0.06 * d, p[9] + up * 0.08 * d, p[8] + up * 0.08 * d, p[7] + up * 0.08 * d, p[6] + up * 0.06 * d])
    return {"forehead": forehead, "nose": nose, "left_cheek": lc, "right_cheek": rc, "chin": chin}


def _zones_from_5(f: np.ndarray, d: float) -> dict[str, np.ndarray]:
    el, er, n, ml, mr = f
    c = (el + er) / 2
    x = (er - el) / (np.linalg.norm(er - el) + 1e-6)  # along the eyes
    y = np.array([-x[1], x[0]])                         # towards the chin
    P = lambda base, dx, dy: base + x * dx * d + y * dy * d  # noqa: E731
    m = (ml + mr) / 2
    mouth_dy = float(np.dot(m - c, y)) / d  # usually ~1.0-1.2
    return {
        "forehead": np.array([P(c, -0.85, -0.45), P(c, 0.85, -0.45), P(c, 0.68, -0.88), P(c, -0.68, -0.88)]),
        "nose": np.array([P(c, -0.12, 0.10), P(c, 0.12, 0.10), P(n, 0.2, -0.12), P(n, -0.2, -0.12)]),
        "left_cheek": np.array([P(el, -0.55, 0.30), P(el, 0.22, 0.30), P(n, -0.34, -0.05),
                                P(ml, -0.14, -0.10), P(c, -0.95, mouth_dy * 0.82)]),
        "right_cheek": np.array([P(er, -0.22, 0.30), P(er, 0.55, 0.30), P(c, 0.95, mouth_dy * 0.82),
                                 P(mr, 0.14, -0.10), P(n, 0.34, -0.05)]),
        "chin": np.array([P(ml, -0.02, 0.36), P(mr, 0.02, 0.36), P(mr, -0.1, 0.76), P(ml, 0.1, 0.76)]),
    }


def _under_eyes_from_68(p: np.ndarray, d: float) -> list[np.ndarray]:
    up = p[27] - p[8]
    up = up / (np.linalg.norm(up) + 1e-6)
    down = -up
    out = []
    for lid in (p[[36, 41, 40, 39]], p[[42, 47, 46, 45]]):  # outer corner -> lower lid -> inner corner
        top = lid + down * 0.07 * d
        out.append(np.vstack([top, (lid + down * 0.27 * d)[::-1]]))
    return out


def _under_eyes_from_5(f: np.ndarray, d: float) -> list[np.ndarray]:
    el, er = f[0], f[1]
    x = (er - el) / (np.linalg.norm(er - el) + 1e-6)
    y = np.array([-x[1], x[0]])
    P = lambda b, dx, dy: b + x * dx * d + y * dy * d  # noqa: E731
    return [np.array([P(e, -0.26, 0.16), P(e, 0.24, 0.16), P(e, 0.2, 0.36), P(e, -0.22, 0.36)]) for e in (el, er)]


# ---------------------------------------------------------------- helpers
def _masked_blur(img: np.ndarray, mask: np.ndarray, sigma: float) -> np.ndarray:
    """Blur that only averages pixels inside the mask (normalised convolution).
    Stops hair, eyebrows and background leaking into skin measurements at the edges."""
    m = mask.astype(np.float32)
    num = cv2.GaussianBlur(img * m, (0, 0), sigma)
    den = cv2.GaussianBlur(m, (0, 0), sigma)
    return num / np.maximum(den, 1e-3)


def _clip01(v):
    return np.clip(v, 0.0, 1.0)


def _components(binary: np.ndarray, min_area: float, max_area: float) -> tuple[int, int]:
    """Count round-ish blobs. Long thin shapes are shadow edges (jaw, nose side, brow), not spots."""
    n, _, stats, _ = cv2.connectedComponentsWithStats(binary.astype(np.uint8), connectivity=8)
    count = total = 0
    for x, y, w, h, area in stats[1:]:
        if not (min_area <= area <= max_area):
            continue
        aspect = max(w, h) / max(min(w, h), 1)
        extent = area / max(w * h, 1)
        if aspect <= 2.6 and extent >= 0.35:
            count += 1
            total += int(area)
    return count, total


def _encode_heat(heat: np.ndarray, out_size: tuple[int, int]) -> str:
    """Grey 0-1 map -> transparent-to-coral PNG (base64) at the original photo size."""
    heat = cv2.resize(heat.astype(np.float32), out_size, interpolation=cv2.INTER_LINEAR)
    heat = _clip01(heat)
    # colour ramp: soft peach -> coral -> deep rose
    stops = np.array([[255, 214, 170], [255, 140, 110], [214, 40, 90]], np.float32)  # RGB
    t = heat * 2
    lo = np.clip(np.floor(t), 0, 1).astype(int)
    frac = (t - lo)[..., None]
    rgb = stops[lo] * (1 - frac) + stops[lo + 1] * frac
    alpha = (np.power(heat, 0.8) * 225)[..., None]
    rgba = np.concatenate([rgb[..., ::-1], alpha], axis=-1).astype(np.uint8)  # BGRA for OpenCV
    ok, buf = cv2.imencode(".png", rgba)
    return base64.b64encode(buf.tobytes()).decode()


ZONE_WORDS = {"forehead": "forehead", "nose": "nose", "left_cheek": "left cheek", "right_cheek": "right cheek", "chin": "chin"}


def _where(zone_out: dict, pick) -> list[str]:
    ranked = sorted(ZONES, key=lambda z: -pick(zone_out[z]))
    return [ZONE_WORDS[z] for z in ranked if pick(zone_out[z]) > 0][:3]


def _join(xs: list[str]) -> str:
    return xs[0] if len(xs) == 1 else ", ".join(xs[:-1]) + " and " + xs[-1]


def findings(zone_out: dict, overall: dict, circle_tone: str | None) -> list[dict]:
    """Plain-English list of what was actually seen, with counts and places."""
    out = []
    dots = sum(v["counts"]["dots"] for v in zone_out.values())
    bumps = sum(v["counts"]["blemishes"] for v in zone_out.values())
    marks = sum(v["counts"]["spots"] for v in zone_out.values())
    if dots >= 20:
        w = _where(zone_out, lambda v: v["counts"]["dots"])
        out.append({"type": "freckles", "count": dots, "where": w, "level": level(overall["spots"]),
                    "text": f"About {dots} small brown dots, mostly on your {_join(w)}. This pattern looks like freckles, which are natural and harmless."})
    count_level = lambda n: "high" if n >= 12 else "moderate" if n >= 6 else "mild"  # noqa: E731
    if bumps >= 2 or overall["blemishes"] >= 25:
        w = _where(zone_out, lambda v: v["counts"]["blemishes"])
        by_count = count_level(bumps)
        by_score = level(overall["blemishes"])
        worst = max(by_count, by_score, key=["clear", "mild", "moderate", "high"].index)
        out.append({"type": "breakouts", "count": bumps, "where": w, "level": worst,
                    "text": f"{bumps} small red bump{'s' if bumps > 1 else ''} on your {_join(w)}, like pimples or irritated spots."})
    if marks >= 2:
        w = _where(zone_out, lambda v: v["counts"]["spots"])
        out.append({"type": "dark_marks", "count": marks, "where": w, "level": count_level(marks),
                    "text": f"{marks} darker mark{'s' if marks > 1 else ''} on your {_join(w)}, such as an old acne mark or a sun spot."})
    for metric, kind, phrase in (("redness", "redness", "Redness"), ("oiliness", "shine", "Shine from oil"),
                                 ("texture", "texture", "Visible texture or pores")):
        if overall[metric] >= 25:
            w = _where(zone_out, lambda v, m=metric: v["scores"][m] if v["scores"][m] >= 30 else 0) or ["face"]
            out.append({"type": kind, "count": None, "where": w, "level": level(overall[metric]),
                        "text": f"{phrase}, mostly on your {_join(w)}."})
    if overall.get("dark_circles", 0) >= 25:
        out.append({"type": "dark_circles", "count": None, "where": ["under-eyes"], "level": level(overall["dark_circles"]),
                    "text": f"Darker under-eyes, {circle_tone}."})
    order = {"high": 0, "moderate": 1, "mild": 2, "clear": 3}
    return sorted(out, key=lambda f: order[f["level"]])


def level(score: float) -> str:
    return "clear" if score < 25 else "mild" if score < 50 else "moderate" if score < 75 else "high"


# ---------------------------------------------------------------- main
def analyze(data: bytes, landmarks68: list | None = None, landmarks_size: tuple[int, int] | None = None,
            heatmaps: bool = True) -> dict:
    img = load_image(data)
    H0, W0 = img.shape[:2]
    if landmarks68 is not None and landmarks_size:
        # browser landmarks are in the coordinates of the image it saw; map to ours
        sx, sy = W0 / landmarks_size[0], H0 / landmarks_size[1]
        landmarks68 = (np.asarray(landmarks68, np.float32) * [sx, sy]).tolist()
    face = detect_face(img, landmarks68)
    check_pose(face, W0, H0)

    d0 = float(np.linalg.norm(face.five[1] - face.five[0]))
    if d0 < 18:
        raise AnalysisError("The face is too small in this photo. Move closer to the camera.")
    scale = EYE_DIST / d0
    work = cv2.resize(img, (round(W0 * scale), round(H0 * scale)),
                      interpolation=cv2.INTER_CUBIC if scale > 1 else cv2.INTER_AREA)
    d = EYE_DIST
    pts68 = face.landmarks68 * scale if face.landmarks68 is not None else None
    zones = _zones_from_68(pts68, d) if pts68 is not None else _zones_from_5(face.five * scale, d)
    eyes = _under_eyes_from_68(pts68, d) if pts68 is not None else _under_eyes_from_5(face.five * scale, d)

    Hh, Ww = work.shape[:2]
    lab = cv2.cvtColor(work, cv2.COLOR_BGR2LAB).astype(np.float32)
    L, A, B = lab[..., 0], lab[..., 1] - 128, lab[..., 2] - 128
    chroma = np.sqrt(A * A + B * B)
    hue = np.degrees(np.arctan2(B, A))

    # face outline: jaw + forehead from 68 landmarks, or an ellipse inside the detector's box
    outline = np.zeros((Hh, Ww), np.uint8)
    if pts68 is not None:
        hull = cv2.convexHull(np.round(np.vstack([pts68[0:17], zones["forehead"]])).astype(np.int32))
        cv2.fillConvexPoly(outline, hull, 1)
    else:
        bx, by, bw, bh = (np.array(face.box, np.float32) * scale)
        cx, cy = bx + bw / 2, by + bh * 0.47
        el, er = face.five[0] * scale, face.five[1] * scale
        ang = float(np.degrees(np.arctan2(er[1] - el[1], er[0] - el[0])))
        cv2.ellipse(outline, (round(cx), round(cy)), (round(bw * 0.49), round(bh * 0.56)), ang, 0, 360, 1, -1)

    # zone masks, clipped to the face outline
    masks: dict[str, np.ndarray] = {}
    for name, poly in zones.items():
        m = np.zeros((Hh, Ww), np.uint8)
        cv2.fillPoly(m, [np.round(poly).astype(np.int32)], 1)
        masks[name] = (m & outline).astype(bool)
    union = np.any(np.stack(list(masks.values())), axis=0)
    if union.sum() < 500:
        raise AnalysisError("We couldn't see enough of the face. Make sure your whole face is in the photo.")

    # skin = pixels whose colour is close to this person's own typical face colour. Hair, brows,
    # glasses and background drop out; bright low-colour shine is kept (that is oiliness).
    ref = union
    L_med = float(np.median(L[ref]))
    a0, b0 = float(np.median(A[ref])), float(np.median(B[ref]))
    dist = np.sqrt((A - a0) ** 2 + (B - b0) ** 2)
    spread = max(6.0, 3.0 * float(np.median(dist[ref])))
    C_ref = float(np.median(chroma[ref]))
    shiny = (L > L_med + 8) & (chroma < 0.85 * C_ref)
    skin = union & (L > 0.5 * L_med) & ((dist < spread) | shiny)
    # fill small holes: a pimple or dark spot is "different" from the skin around it, but it IS skin
    close_k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(0.16 * d) | 1,) * 2)
    skin = cv2.morphologyEx(skin.astype(np.uint8), cv2.MORPH_CLOSE, close_k).astype(bool) & union
    for k in masks:
        masks[k] &= skin
    union = skin
    A_med = float(np.median(A[skin]))
    C_med = C_ref
    L_std = float(np.std(L[skin]))

    # ---- per-pixel maps
    # all local comparisons use skin-only blurs, so edges of hair/brows/background don't count
    s_spot = 0.12 * d
    dL = (L - _masked_blur(L, skin, s_spot)) * skin
    dA = (A - _masked_blur(A, skin, 0.09 * d)) * skin
    hp = (L - _masked_blur(L, skin, 0.025 * d)) * skin
    # small pigment dots (freckles, tiny marks): darker AND browner (more yellow) than the skin
    # just around them. Found at a fine scale so even faint freckles count.
    sg = 0.03 * d
    dL_fine = (L - _masked_blur(L, skin, sg)) * skin
    dB_fine = (B - _masked_blur(B, skin, sg)) * skin
    pig = (-dL_fine + 1.5 * dB_fine) / (L_med / 100)
    pig_thr = max(7.0, 1.8 * float(np.std(pig[skin]))) if skin.any() else 99.0
    pig_bin = (pig > pig_thr) & (dL_fine < 0) & (dA < 4) & skin
    pig_dilated = cv2.dilate(pig_bin.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)

    # structural edges (smile lines, face outline, hairline) are not "texture": find the
    # strongest large-scale edges and leave them out of the texture measure
    Ls = cv2.GaussianBlur(L, (0, 0), 0.03 * d)
    grad = cv2.magnitude(cv2.Sobel(Ls, cv2.CV_32F, 1, 0), cv2.Sobel(Ls, cv2.CV_32F, 0, 1))
    edge = (grad > np.percentile(grad[skin], 85)) & skin if skin.any() else np.zeros_like(skin)
    edge = cv2.dilate(edge.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(0.05 * d) | 1,) * 2)).astype(bool)
    flat = skin & ~edge & ~pig_dilated  # freckles are colour, not texture
    hp = hp * flat
    local_std = np.sqrt(np.maximum(_masked_blur(hp * hp, flat, 0.05 * d), 0))

    red_map = _clip01((A - A_med - 3) / 12)
    shine_thr = L_med + max(16.0, 1.6 * L_std)
    shine_map = _clip01((L - shine_thr + 8) / 26) * _clip01((1.15 * C_med - chroma) / (0.6 * C_med + 1e-6))
    spot_thr = max(5.0, 1.4 * float(np.std(dL[skin])))
    spot_map = _clip01((-dL - spot_thr * 0.6) / (spot_thr * 1.2)) * (dA < 3)
    blem_map = _clip01((dA - 2.5) / 7)
    tex_map = _clip01((local_std / (L_med / 100) - 1.0) / 2.5) * ~(L > shine_thr - 6) * flat

    erode = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(0.07 * d) | 1,) * 2)
    min_a, max_a = (0.035 * d) ** 2, (0.22 * d) ** 2

    zone_out = {}
    zone_tex_raw = {}
    for name, m in masks.items():
        inner = cv2.erode(m.astype(np.uint8), erode).astype(bool)
        if name in ("nose", "forehead"):  # nostrils, nose-side shadows and hair wisps at the hairline are not spots
            inner = cv2.erode(inner.astype(np.uint8), erode).astype(bool)
        n_px = max(int(m.sum()), 1)

        # redness: hue shift toward red + share of pixels clearly redder than this face's own median
        hue_z = float(np.median(hue[m])) if m.any() else 55.0
        red_abs = float(_clip01((58 - hue_z) / 22))
        red_rel = float(_clip01(np.mean(A[m] > A_med + 6) / 0.30)) if m.any() else 0.0
        redness = 100 * (0.45 * red_abs + 0.55 * red_rel)

        # oiliness: share of bright, low-colour pixels (specular shine)
        shine_frac = float(np.mean((L[m] > shine_thr) & (chroma[m] < 1.15 * C_med))) if m.any() else 0.0
        oiliness = 100 * float(_clip01(shine_frac / 0.10))

        # spots: dark patches compared with the skin just around them
        spot_bin = (dL < -spot_thr) & (dA < 3) & inner
        n_spots, spot_area = _components(spot_bin, min_a, (0.15 * d) ** 2)  # real dark spots are small; big dark areas are shadows
        # mostly HOW MANY spots, plus their total size relative to the face (not to the zone,
        # so one faint mark in a small zone can't look like a big problem)
        spots = 100 * float(_clip01(0.6 * n_spots / 6 + 0.4 * (spot_area / d ** 2) / 0.05))
        # small pigment dots per face-unit area (d^2); clear skin ~0-25, freckled ~80+
        n_dots, _ = _components(pig_bin & inner, 3, (0.06 * d) ** 2)
        dot_density = n_dots / max(inner.sum() / d ** 2, 0.05)
        spots = max(spots, 100 * float(_clip01((dot_density - 20) / 60)))

        # blemishes: small red bumps (local redness peaks)
        blem_bin = (dA > 4.5) & inner
        n_blem, blem_area = _components(blem_bin, min_a * 0.6, max_a * 0.6)
        blemishes = 100 * float(_clip01(0.6 * n_blem / 5 + 0.4 * (blem_area / d ** 2) / 0.035))

        # texture: fine-detail energy, normalised by brightness
        tex_px = inner & flat & ~(L > shine_thr - 6)
        tex = float(np.median(local_std[tex_px])) / (L_med / 100) if tex_px.sum() > 50 else 0.0
        zone_tex_raw[name] = tex
        texture = 100 * float(_clip01((tex - 1.0) / 2.5))

        zone_out[name] = {
            "scores": {k: round(v, 1) for k, v in
                       dict(redness=redness, oiliness=oiliness, spots=spots, texture=texture, blemishes=blemishes).items()},
            "counts": {"spots": n_spots, "blemishes": n_blem, "dots": n_dots},
            "area_px": n_px,
            "polygon": np.round(zones[name] / scale, 1).tolist(),  # in original-photo pixels
        }

    # ---- overall: area-weighted average of zones
    areas = np.array([zone_out[z]["area_px"] for z in ZONES], np.float32)
    w_area = areas / areas.sum()
    overall = {}
    for k in ZONE_METRICS:
        vals = np.array([zone_out[z]["scores"][k] for z in ZONES])
        overall[k] = round(float(0.75 * np.dot(vals, w_area) + 0.25 * vals.max()), 1)
    # ---- dark circles: under-eye brightness vs the person's own cheeks
    eye_mask = np.zeros((Hh, Ww), np.uint8)
    for poly in eyes:
        cv2.fillPoly(eye_mask, [np.round(poly).astype(np.int32)], 1)
    eye_mask = eye_mask.astype(bool) & (L > 0.45 * L_med) & ~(L > shine_thr)
    cheek_mask = masks["left_cheek"] | masks["right_cheek"]
    circle_tone = None
    if eye_mask.sum() > 80 and cheek_mask.sum() > 80:
        L_cheek, L_eye = float(np.median(L[cheek_mask])), float(np.median(L[eye_mask]))
        drop = (L_cheek - L_eye) / (L_med / 100)  # % darker than the cheeks
        overall["dark_circles"] = round(100 * float(_clip01((drop - 4) / 14)), 1)
        if overall["dark_circles"] >= 25:
            db = float(np.median(B[eye_mask]) - np.median(B[cheek_mask]))
            circle_tone = "brownish (pigment)" if db >= 0 else "bluish or purple (thin skin, veins or shadow)"
    else:
        overall["dark_circles"] = 0.0
    dark_map = np.zeros_like(L)
    if eye_mask.any():
        ref_L = float(np.median(L[cheek_mask])) if cheek_mask.any() else L_med
        dark_map = _clip01((ref_L - L - 3) / 14) * eye_mask

    skin_score = round(100 - sum(WEIGHTS[k] * overall[k] for k in METRICS), 0)

    t_oil = (zone_out["forehead"]["scores"]["oiliness"] + zone_out["nose"]["scores"]["oiliness"]) / 2
    u_oil = (zone_out["left_cheek"]["scores"]["oiliness"] + zone_out["right_cheek"]["scores"]["oiliness"]
             + zone_out["chin"]["scores"]["oiliness"]) / 3
    if t_oil >= 45 and u_oil >= 35:
        skin_type = "oily"
    elif t_oil >= 35 and u_oil < 30:
        skin_type = "combination"
    elif t_oil < 15 and u_oil < 15 and overall["texture"] >= 45:
        skin_type = "dry"
    else:
        skin_type = "normal"

    concerns = sorted(
        [{"metric": k, "score": overall[k], "level": level(overall[k]),
          "worst_zone": "under_eyes" if k == "dark_circles" else max(ZONES, key=lambda z: zone_out[z]["scores"][k])}
         for k in METRICS if overall[k] >= 25],
        key=lambda c: -c["score"])

    # ---- photo quality
    gray = cv2.cvtColor(work, cv2.COLOR_BGR2GRAY)
    sharp = float(cv2.Laplacian(gray, cv2.CV_64F)[union].var())
    l_cheek = float(np.median(L[masks["left_cheek"]])) if masks["left_cheek"].any() else L_med
    r_cheek = float(np.median(L[masks["right_cheek"]])) if masks["right_cheek"].any() else L_med
    tilt = abs(float(np.degrees(np.arctan2(*(face.five[1] - face.five[0])[::-1]))))
    warnings = []
    if L_med < 95: warnings.append("The photo is quite dark. Face a window or a lamp for a more accurate scan.")
    if L_med > 225: warnings.append("The photo is very bright. Too much light can hide redness and spots.")
    if abs(l_cheek - r_cheek) > 28: warnings.append("One side of your face is in shadow. Even, front-facing light gives fairer results.")
    if sharp < 25: warnings.append("The photo looks blurry. Hold still or clean the camera lens.")
    if d0 < 60: warnings.append("Your face is small in the frame. Move closer for more detail.")
    if tilt > 12: warnings.append("Your head is tilted. Look straight at the camera.")
    if face.faces_found > 1: warnings.append("More than one face was found. We analysed the largest one.")
    confidence = max(0.3, 1 - 0.14 * len(warnings))

    result = {
        "skin_score": skin_score,
        "overall": overall,
        "levels": {k: level(v) for k, v in overall.items()},
        "skin_type_guess": skin_type,
        "concerns": concerns,
        "zones": zone_out,
        "under_eyes": {"polygons": [np.round(p / scale, 1).tolist() for p in eyes], "tone": circle_tone},
        "findings": findings(zone_out, overall, circle_tone),
        "quality": {"brightness": round(L_med / 2.55), "sharpness": round(sharp, 1), "eye_distance_px": round(d0),
                    "warnings": warnings, "confidence": round(confidence, 2),
                    "landmarks": "68-point (browser)" if face.landmarks68 is not None else "5-point (YuNet)"},
        "image_size": [W0, H0],
        "face_box": list(face.box),
    }
    if heatmaps:
        inner_all = cv2.erode(union.astype(np.uint8), erode).astype(np.float32)
        face_mask = cv2.GaussianBlur(inner_all, (0, 0), 0.03 * d)
        spot_map = np.maximum(spot_map, _clip01((pig - pig_thr * 0.7) / pig_thr) * (dL_fine < 0))
        maps = {"redness": red_map, "oiliness": shine_map, "spots": spot_map, "texture": tex_map, "blemishes": blem_map}
        result["heatmaps"] = {
            k: _encode_heat(cv2.GaussianBlur(v, (0, 0), 0.03 * d) * face_mask, (W0, H0)) for k, v in maps.items()
        }
        result["heatmaps"]["dark_circles"] = _encode_heat(cv2.GaussianBlur(dark_map.astype(np.float32), (0, 0), 0.04 * d), (W0, H0))
    return result
