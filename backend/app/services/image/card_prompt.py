"""Wording for the picture-card model. Kept free of database imports so tests can load it alone."""

WORD_PROMPT = ("A simple, friendly picture card for a young child's speech practice. Flat illustration, "
               "bold outlines, bright colours, plain white background, no text or letters. If it is an action "
               "or a sound, show a friendly animal or child clearly doing it. It shows: {}")

SENTENCE_PROMPT = ("A simple, friendly picture card for a young child's speech practice. Flat illustration, "
                   "bold outlines, bright colours, plain white background, no text, letters or speech bubbles. "
                   "Draw ONE clear scene that shows the whole sentence: every person, animal or object it names "
                   "and the action it describes, each easy to recognise, with nothing extra in the scene. "
                   "Keep the number of things and their colours exactly as the sentence says. "
                   "The sentence is: \"{}\"")


def build_prompt(english: str, is_sentence: bool = False) -> str:
    """Prompt for the image model; sentences ask for one scene, single words for one subject."""
    text = " ".join(str(english or "").split())[:200]
    return (SENTENCE_PROMPT if is_sentence else WORD_PROMPT).format(text)
