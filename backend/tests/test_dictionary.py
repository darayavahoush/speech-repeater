from app.services import dictionary


def test_real_words_pass():
    for w in ["cat", "Apple ", "running", "dogs", "ice-cream", "mama", "colour", "dosa"]:
        assert dictionary.is_known(w), w


def test_gibberish_is_unknown():
    for w in ["blorptang", "asdfgh", "qzxv", "kjhkjh", "b4ll", "!!", ""]:
        assert not dictionary.is_known(w), w


def test_gibberish_gets_no_suggestions():
    assert dictionary.suggest("blorptang") == []
    assert dictionary.suggest("asdfgh") == []


def test_typos_get_the_word_they_meant():
    assert "banana" in dictionary.suggest("bannana")
    assert "elephant" in dictionary.suggest("elefant")
    assert "water" in dictionary.suggest("wotar")
    assert dictionary.suggest("tigr")[0] == "tiger"


def test_suggestions_are_at_most_three_and_never_the_word_itself():
    out = dictionary.suggest("bal")
    assert len(out) <= 3 and "bal" not in out
