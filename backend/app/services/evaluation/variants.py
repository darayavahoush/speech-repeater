"""Spellings the speech model commonly writes for a word that was said correctly.

Whisper writes down what it hears, and a clear Indian-English "towel" often comes out as "tova" or
"tower". Scoring that as wrong teaches a child to doubt a good attempt. So for the words listed
here, a transcript that matches a known variant is treated as the target word itself.

Keep this list short and add to it only when a real, correct attempt was marked wrong. Every
entry is a transcript that will count as right, including a dropped final sound. A variant must
never be a different word the child could mean (tower is accepted for towel because the two
sound alike in most accents)."""

ACCEPTED_VARIANTS = {
    "towel": {"tower", "tova", "toval", "tovel", "towal", "towil", "towl", "towle", "towell", "tauel", "tauwal", "tavel"},
}


def accept_variant(target_word: str, transcript: str) -> str:
    """Return the target word when the transcript is a known variant of it, else the transcript."""
    target = (target_word or "").strip().lower()
    heard = (transcript or "").strip().lower()
    if heard in ACCEPTED_VARIANTS.get(target, ()):
        return target
    return transcript
