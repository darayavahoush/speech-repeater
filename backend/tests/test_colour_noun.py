from app.services.image import matcher


def _fake(types):
    return lambda w: {"path": "x.png" if types.get(w) else None, "match_type": types.get(w, "none")}


def test_colour_and_known_noun(monkeypatch):
    monkeypatch.setattr(matcher, "find_image", _fake({"dog": "exact"}))
    assert matcher.is_colour_noun("yellow dog")
    assert matcher.is_colour_noun("  Yellow   Dog ")


def test_unknown_or_loose_noun_is_drawn_instead(monkeypatch):
    monkeypatch.setattr(matcher, "find_image", _fake({"blorptang": "semantic", "cat": "web"}))
    assert not matcher.is_colour_noun("yellow blorptang")
    assert not matcher.is_colour_noun("yellow cat")


def test_other_phrases_are_not_colour_nouns(monkeypatch):
    monkeypatch.setattr(matcher, "find_image", _fake({"dog": "exact"}))
    assert not matcher.is_colour_noun("the dog")
    assert not matcher.is_colour_noun("red yellow")
    assert not matcher.is_colour_noun("big yellow dog")
    assert not matcher.is_colour_noun("yellow")
