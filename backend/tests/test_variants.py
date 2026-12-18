from app.services.evaluation.variants import accept_variant


def test_known_variant_counts_as_the_word():
    assert accept_variant("towel", "tova") == "towel"
    assert accept_variant("Towel", " Tower ") == "towel"


def test_other_transcripts_are_left_alone():
    assert accept_variant("towel", "toy") == "toy"
    assert accept_variant("towel", "") == ""


def test_variants_only_apply_to_their_own_word():
    assert accept_variant("cow", "tova") == "tova"
