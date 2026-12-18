"""Wording for the picture-card model. Kept free of database imports so tests can load it alone."""

WORD_PROMPT = ("A simple, friendly picture card for a young child's speech practice. Flat illustration, "
               "bold outlines, bright colours, plain white background, no text or letters. If it is an action "
               "or a sound, show a friendly child or animal character clearly doing it, close up, so the action is obvious "
               "(for example a child's face with eyes shut for 'blink'). Always include a character or a real object; "
               "never draw only abstract shapes, balls, dots, motion lines or symbols. It shows: {}")

SENTENCE_PROMPT = ("A simple, friendly picture card for a young child's speech practice. Flat illustration, "
                   "bold outlines, bright colours, plain white background, no text, letters or speech bubbles. "
                   "Draw ONE clear scene that shows the whole sentence: every person, animal or object it names "
                   "and the action it describes, each easy to recognise, with nothing extra in the scene. "
                   "Keep the number of things and their colours exactly as the sentence says. "
                   "The sentence is: \"{}\"")


SCENE_PROMPT = ("A simple, friendly picture card for a young child's speech practice. Flat illustration, "
                "bold outlines, bright colours, plain white background, no text, letters or speech bubbles. "
                "Draw exactly this scene: {}")


HINT_PROMPT = ("A simple, friendly picture card for a young child's speech practice. Flat illustration, "
               "bold outlines, bright colours, plain white background, no text, letters or speech bubbles. "
               "Draw exactly this: {} (it is for the word or sentence \"{}\")")


def build_prompt(english: str, is_sentence: bool = False, scene: str | None = None, hint: str | None = None) -> str:
    """Prompt for the image model. With a `scene` written by the describer it draws that; without one,
    sentences ask for one scene and single words for one subject."""
    if scene:
        return SCENE_PROMPT.format(" ".join(scene.split())[:400])
    text = " ".join(str(english or "").split())[:200]
    note = " ".join(str(hint or "").split())[:200]
    if note:
        return HINT_PROMPT.format(note, text)
    return (SENTENCE_PROMPT if is_sentence else WORD_PROMPT).format(text)
