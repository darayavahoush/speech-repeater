import pytest

from app.services.evaluation.scorer import score_phonemes

# (word's phonemes, what was heard): all common in Indian English, so all should score as right
ACCEPTED = [
    (["DH", "AH"], ["D", "AH"]),          # the
    (["M", "EY", "K"], ["M", "EH", "K"]),  # make
    (["G", "OW"], ["G", "AO"]),            # go
    (["V", "AY", "N"], ["W", "AY", "N"]),  # vine
    (["TH", "IH", "N"], ["T", "IH", "N"]), # thin
    (["V", "EH", "T"], ["B", "EH", "T"]),  # vet
]

# real mix-ups a therapist would want flagged
FLAGGED = [
    (["S", "AH", "N"], ["SH", "AH", "N"]),  # sun heard as shun
    (["K", "AE", "T"], ["T", "AE", "T"]),   # cat heard as tat
    (["B", "AE", "T"], ["P", "AE", "T"]),   # bat heard as pat
    (["R", "AE", "N"], ["W", "AE", "N"]),   # ran heard as wan
]


@pytest.mark.parametrize("expected,heard", ACCEPTED)
def test_indian_english_variants_are_accepted(expected, heard):
    res = score_phonemes(expected, heard)
    assert all(m.correct for m in res.matches)
    assert res.accuracy == 100.0


@pytest.mark.parametrize("expected,heard", FLAGGED)
def test_real_errors_are_still_flagged(expected, heard):
    res = score_phonemes(expected, heard)
    assert not all(m.correct for m in res.matches)
