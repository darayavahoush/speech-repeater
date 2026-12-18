"""English dictionary check for typed words.

Used by /input-word so that a made-up word ("blorptang") is stopped before any
audio or picture is made for it, and the teacher is asked "Did you mean ...?"
instead. Only English is checked: there is no reliable Hindi/Kannada word list.
"""
import re
import threading

from rapidfuzz import process
from rapidfuzz.distance import Levenshtein

# Words children's therapy sessions use that the standard English list lacks
# (British spellings, Indian-English food and family words). Add more as needed.
EXTRA_WORDS = {
    "aeroplane", "colour", "colours", "coloured", "favourite", "neighbour",
    "dosa", "idli", "roti", "chapati", "paneer", "samosa", "laddoo", "ladoo",
    "biryani", "chutney", "sambar", "papad", "lassi", "jalebi",
    "mama", "papa", "amma", "appa", "didi", "bhaiya", "aunty", "namaste",
}

MIN_SUGGESTION_FREQUENCY = 2000  # skips rare names and fragments such as "azov"

_lock = threading.Lock()
_spell = None
_vocab = None


def _load():
    global _spell, _vocab
    if _spell is None:
        with _lock:
            if _spell is None:
                from spellchecker import SpellChecker
                spell = SpellChecker()
                freq = spell.word_frequency.dictionary
                vocab = {w for w, n in freq.items() if w.isalpha() and n >= MIN_SUGGESTION_FREQUENCY}
                _vocab = sorted(vocab | EXTRA_WORDS)
                _spell = spell
    return _spell, _vocab


def _parts(word: str):
    """'ice-cream' -> ['ice', 'cream']; None if the text has anything but letters, hyphens and apostrophes."""
    w = word.strip().lower().replace("\u2019", "'")
    if not re.fullmatch(r"[a-z]+(?:['-][a-z]+)*", w):
        return None
    return re.split(r"['-]", w)


def is_known(word: str) -> bool:
    parts = _parts(word)
    if not parts:
        return False
    spell, _ = _load()
    return all(p in EXTRA_WORDS or p in spell for p in parts)


def suggest(word: str, limit: int = 3) -> list:
    """Real words close to `word`, closest first, then most common. Empty for gibberish."""
    w = word.strip().lower()
    if not re.fullmatch(r"[a-z]+", w):
        return []
    _, vocab = _load()
    max_edits = 1 if len(w) <= 4 else 2
    hits = process.extract(w, vocab, scorer=Levenshtein.distance, score_cutoff=max_edits, limit=None)
    freq = _load()[0].word_frequency.dictionary
    # closest first; among equals, a word the app teaches or that is common comes first
    hits.sort(key=lambda h: (h[1], h[0] not in EXTRA_WORDS, -freq.get(h[0], 0)))
    return [h[0] for h in hits[:limit] if h[0] != w]
