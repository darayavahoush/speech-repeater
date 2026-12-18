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
