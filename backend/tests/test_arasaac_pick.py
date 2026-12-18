from app.services.image.matcher import pick_arasaac

def item(i, *kws):
    return {"_id": i, "keywords": [{"keyword": k} for k in kws]}

def test_rejects_loose_neighbour():
    # what a loose search for "growl" can return: related, but not the word
    results = [item(1, "oink", "pig", "grunt"), item(2, "snort")]
    assert pick_arasaac(results, "growl") is None

def test_picks_exact_keyword_not_first_hit():
    results = [item(1, "oink", "pig"), item(2, "growl", "snarl", "dog")]
    assert pick_arasaac(results, "growl")["_id"] == 2

def test_prefers_most_specific_exact_hit():
    results = [item(7, "ball", "game", "toy", "sport"), item(8, "ball")]
    assert pick_arasaac(results, "Ball ")["_id"] == 8

def test_handles_empty_and_odd_input():
    assert pick_arasaac([], "cat") is None
    assert pick_arasaac(None, "cat") is None
    assert pick_arasaac([{"_id": 1}], "cat") is None
