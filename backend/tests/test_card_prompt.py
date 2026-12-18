from app.services.image.card_prompt import build_prompt


def test_word_prompt_keeps_single_subject_wording():
    p = build_prompt("growl")
    assert p.endswith("It shows: growl")
    assert "ONE clear scene" not in p


def test_sentence_prompt_asks_for_whole_scene_without_text():
    p = build_prompt("the dog is running", is_sentence=True)
    assert "The sentence is: \"the dog is running\"" in p
    assert "ONE clear scene" in p
    assert "no text" in p


def test_prompt_cleans_whitespace_and_caps_length():
    assert "a  dog\n runs" not in build_prompt("a  dog\n runs", True)
    assert len(build_prompt("x" * 500, True)) < len(build_prompt("", True)) + 210


def test_word_prompt_forbids_abstract_pictures():
    p = build_prompt("blink")
    assert "eyes shut" in p and "never draw only abstract" in p


def test_scene_replaces_word_wording():
    p = build_prompt("blink", scene="A smiling child, close-up, eyes shut.")
    assert p.endswith("Draw exactly this scene: A smiling child, close-up, eyes shut.")
    assert "It shows:" not in p


def test_describer_is_off_without_settings(monkeypatch):
    from app.services.image import scene
    monkeypatch.delenv("AZURE_SCENE_DEPLOYMENT", raising=False)
    assert scene.describe_scene("blink") is None


def test_describer_returns_clean_scene_and_survives_errors(monkeypatch):
    from app.services.image import scene
    for k, v in {"AZURE_IMAGE_ENDPOINT": "https://x.openai.azure.com", "AZURE_IMAGE_KEY": "k", "AZURE_SCENE_DEPLOYMENT": "scene"}.items():
        monkeypatch.setenv(k, v)
    sent = {}

    class Res:
        def raise_for_status(self): pass
        def json(self): return {"choices": [{"message": {"content": ' "A child\n with eyes shut." '}}]}

    def fake_post(url, **kw):
        sent.update(url=url, **kw)
        return Res()

    monkeypatch.setattr(scene.requests, "post", fake_post)
    assert scene.describe_scene("blink") == "A child with eyes shut."
    assert sent["url"].endswith("/openai/v1/chat/completions") and sent["json"]["model"] == "scene"
    assert 'The word is: "blink"' in sent["json"]["messages"][1]["content"]

    def boom(url, **kw): raise RuntimeError("down")
    monkeypatch.setattr(scene.requests, "post", boom)
    assert scene.describe_scene("blink") is None


def test_teacher_hint_overrides_and_reaches_the_describer(monkeypatch):
    p = build_prompt("blink", hint="a girl closing her eyes")
    assert "Draw exactly this: a girl closing her eyes" in p and '"blink"' in p
    assert "closing her eyes" not in build_prompt("blink")

    from app.services.image import scene
    for k, v in {"AZURE_IMAGE_ENDPOINT": "https://x.openai.azure.com", "AZURE_IMAGE_KEY": "k", "AZURE_SCENE_DEPLOYMENT": "scene"}.items():
        monkeypatch.setenv(k, v)
    sent = {}

    class Res:
        def raise_for_status(self): pass
        def json(self): return {"choices": [{"message": {"content": "A girl with her eyes closed."}}]}

    monkeypatch.setattr(scene.requests, "post", lambda url, **kw: (sent.update(kw), Res())[1])
    assert scene.describe_scene("blink", hint="a girl closing her eyes")
    assert "a girl closing her eyes" in sent["json"]["messages"][1]["content"]
