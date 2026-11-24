import ingredients as I

LABEL = """NET VOL 30ml
INGREDIENTS: Aqua (Water), Niacinamide 10%, Glycerin, Butylene Glyc0l, Zinc PCA,
Sodium Hyaluronate, Alcohol Denat., Cocos Nucifera (Coconut) Oil, Parfum,
Linalool, Phenoxyethanol, Cetearyl Alcohol.
Directions: apply 2-3 drops morning and evening."""

SENSITIVE_ACNE = {"skin_type": "oily", "sensitive": True, "concerns": ["acne"]}


def names(result):
    return [r["name"] for r in result["items"]]


def test_knowledge_base_is_valid_and_has_no_duplicate_names():
    items, lookup = I.knowledge()
    assert len(items) >= 150
    seen = set()
    for it in items:
        assert it["name"] and isinstance(it["aliases"], list)
        assert it["name"].lower() not in seen
        seen.add(it["name"].lower())
        assert set(it["good_for"]) <= set(I.CONCERN_LABEL)


def test_finds_list_and_stops_at_directions():
    r = I.analyze_text(LABEL)
    assert names(r)[0] == "Water"
    assert "Cetearyl Alcohol" in names(r)
    assert not any("drops" in n.lower() for n in names(r))


def test_ocr_typos_are_matched():
    r = I.analyze_text("Ingredients: Niacinamid, Glyceryn, Butylene Glyc0l, Phenoxyethanoll")
    assert names(r) == ["Niacinamide", "Glycerin", "Butylene Glycol", "Phenoxyethanol"]


def test_short_unknown_words_are_not_forced_to_a_match():
    r = I.analyze_text("Ingredients: Water, Gum, Salt water extract of something rare")
    assert r["items"][1]["matched"] is False


def test_fatty_alcohol_is_not_called_drying():
    r = I.analyze_text("Ingredients: Water, Cetyl Alcohol, Cetearyl Alcohol", {"skin_type": "dry", "sensitive": True})
    assert all(x["verdict"] != "avoid" for x in r["items"])


def test_drying_alcohol_high_up_is_avoid_for_dry_skin():
    r = I.analyze_text("Ingredients: Alcohol Denat., Water, Glycerin", {"skin_type": "dry"})
    assert r["items"][0]["verdict"] == "avoid"


def test_fragrance_is_avoid_only_for_sensitive_skin():
    normal = I.analyze_text(LABEL, {"skin_type": "normal"})
    sens = I.analyze_text(LABEL, SENSITIVE_ACNE)
    f = lambda r: next(x for x in r["items"] if x["name"] == "Fragrance")["verdict"]  # noqa: E731
    assert f(normal) == "caution" and f(sens) == "avoid"
    assert sens["summary"]["fragrance_free"] is False


def test_pore_clogging_oil_is_avoid_for_acne_prone():
    r = I.analyze_text(LABEL, SENSITIVE_ACNE)
    assert next(x for x in r["items"] if x["name"] == "Coconut Oil")["verdict"] == "avoid"


def test_helpful_actives_match_concerns():
    r = I.analyze_text(LABEL, SENSITIVE_ACNE)
    assert "Niacinamide" in r["summary"]["highlights"]


def test_retinol_is_avoid_in_pregnancy():
    r = I.analyze_text("Ingredients: Water, Retinol, Squalane", {"pregnant": True})
    assert r["items"][1]["verdict"] == "avoid"


def test_profile_changes_the_overall_score():
    assert I.analyze_text(LABEL, SENSITIVE_ACNE)["summary"]["score"] < I.analyze_text(LABEL, {})["summary"]["score"]


def test_text_without_ingredients_is_handled():
    r = I.analyze_text("")
    assert r["items"] == [] and r["summary"]["score"] is None


def test_near_identical_different_ingredients_are_not_guessed():
    # "retinel" is equally close to retinol and retinal: we must not pick one at random
    r = I.analyze_text("Ingredients: Water, Retinel")
    assert r["items"][1]["matched"] is False


def test_score_agrees_with_the_headline():
    # many "good" ingredients must not hide two to avoid
    r = I.analyze_text(LABEL, {"sensitive": True})
    assert r["summary"]["counts"]["avoid"] >= 2
    assert r["summary"]["score"] < 70 and r["summary"]["verdict"] == "avoid"
