import pytest
from app.services.image import matcher


def test_word_variants():
    assert matcher.word_variants("growling")[:3] == ["growling", "growl", "growle"]
    assert "dog" in matcher.word_variants("dogs")
    assert "try" in matcher.word_variants("tried")
    assert "run" in matcher.word_variants("running")
    assert matcher.word_variants("bus") == ["bus"]      # no "bu"
    assert matcher.word_variants("glass") == ["glass"]  # no "glas"


def test_openmoji_index_tiers():
    assert matcher.openmoji_lookup("dog", "exact")
    assert matcher.openmoji_lookup("dogs", "exact") == matcher.openmoji_lookup("dog", "exact")
    assert matcher.openmoji_lookup("apple", "exact") != "F8FF"          # not the Apple logo
    assert matcher.openmoji_lookup("growl", "exact") is None            # no emoji is called "growl"
    assert matcher.openmoji_lookup("growl", "tag")                      # but one mentions it
    assert matcher.openmoji_lookup("qwertyzzz", "exact") is None
    assert matcher.openmoji_lookup("qwertyzzz", "tag") is None


@pytest.fixture
def lib(monkeypatch, tmp_path):
    calls = []
    monkeypatch.setattr(matcher, "DATA_DIR", tmp_path)
    monkeypatch.setattr(matcher, "_index", {"seed": "seed.png"})
    monkeypatch.setattr(matcher, "load_index", lambda: None)
    monkeypatch.setattr(matcher, "save_index", lambda: None)
    monkeypatch.setattr(matcher, "_concepts", {})
    monkeypatch.setattr(matcher, "fetch_from_arasaac", lambda w: None)
    monkeypatch.setattr(matcher, "concept_for", lambda w: None)
    monkeypatch.setattr(matcher, "fetch_openmoji", lambda hx: f"openmoji_{hx}.png")
    for name in ("fetch_from_wikimedia", "fetch_from_pixabay_hq", "fetch_from_web", "fetch_from_pixabay", "semantic_match"):
        monkeypatch.setattr(matcher, name, lambda w, n=name: calls.append(n))
    return calls


def test_arasaac_exact_first(lib, monkeypatch):
    monkeypatch.setattr(matcher, "fetch_from_arasaac", lambda w: "cat.png" if w == "cat" else None)
    r = matcher.find_image("cats")
    assert r["match_type"] == "arasaac" and r["path"].endswith("cat.png")


def test_openmoji_exact_when_arasaac_misses(lib):
    r = matcher.find_image("dog")
    assert r["match_type"] == "openmoji" and "openmoji_" in r["path"]


def test_concept_layer_finds_a_close_picture(lib, monkeypatch):
    monkeypatch.setattr(matcher, "concept_for", lambda w: "angry")
    r = matcher.find_image("growl")
    assert r["match_type"] == "concept" and r["word"] == "angry"


def test_tag_layer_without_concept(lib):
    r = matcher.find_image("growl")
    assert r["match_type"] == "openmoji_tag"


def test_loose_match_types_are_untrusted():
    from pathlib import Path
    src = (Path(__file__).resolve().parent.parent / "app" / "main.py").read_text()
    line = next(l for l in src.splitlines() if l.startswith("UNTRUSTED_MATCHES"))
    assert '"concept"' in line and '"openmoji_tag"' in line
    assert '"openmoji"' not in line.replace('"openmoji_tag"', "")


def test_falls_through_to_old_layers_for_nonsense(lib, monkeypatch):
    monkeypatch.setattr(matcher, "fetch_from_wikimedia", lambda w: "x_wikimedia.png")
    r = matcher.find_image("qwertyzzz")
    assert r["match_type"] == "wikimedia"
