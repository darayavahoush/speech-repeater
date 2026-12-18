from app.services import indic_check


def fake(monkeypatch, reply):
    indic_check._cached.cache_clear()
    monkeypatch.setattr(indic_check, "_ask", lambda w, l, timeout: reply)


def test_hinglish_becomes_native_script(monkeypatch):
    fake(monkeypatch, '{"status":"ok","word":"कुत्ता"}')
    assert indic_check.check("kutta", "hindi") == {"status": "ok", "word": "कुत्ता"}


def test_kannada_roman_input(monkeypatch):
    fake(monkeypatch, '```json\n{"status":"ok","word":"ನಾಯಿ"}\n```')
    assert indic_check.check("naayi", "kannada")["word"] == "ನಾಯಿ"


def test_suggestions_must_be_in_the_right_script(monkeypatch):
    fake(monkeypatch, '{"status":"suggest","suggestions":["पानी","paani","ನೀರು"]}')
    assert indic_check.check("panii", "hindi") == {"status": "suggest", "suggestions": ["पानी"]}


def test_gibberish_is_unknown(monkeypatch):
    fake(monkeypatch, '{"status":"unknown"}')
    assert indic_check.check("asdfgh", "hindi")["status"] == "unknown"


def test_wrong_script_or_junk_reply_lets_word_through(monkeypatch):
    fake(monkeypatch, '{"status":"ok","word":"kutta"}')
    assert indic_check.check("kutta", "hindi") is None
    fake(monkeypatch, "sorry, I can't")
    assert indic_check.check("kutta2", "hindi") is None


def test_model_failure_lets_word_through(monkeypatch):
    indic_check._cached.cache_clear()
    def boom(*a, **k): raise RuntimeError("down")
    monkeypatch.setattr(indic_check, "_ask", boom)
    assert indic_check.check("kutta", "hindi") is None


def test_known_words_skip_the_model(monkeypatch):
    def boom(*a, **k): raise AssertionError("model called")
    monkeypatch.setattr(indic_check, "_ask", boom)
    assert indic_check.check("कुत्ता", "hindi", {"कुत्ता": "dog"})["status"] == "ok"
