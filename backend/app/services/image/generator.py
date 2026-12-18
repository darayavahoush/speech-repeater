"""Draw a card with an Azure image model when the library has nothing suitable; keep it in the DB."""
import base64
import hashlib
import os

import cv2
import numpy as np
import requests

from app.core.database import SessionLocal, engine
from app.core.models import GeneratedImage
from app.services.image.card_prompt import build_prompt
from app.services.image.scene import describe_scene

_table_ready = False


def card_for(text: str, language: str, english: str, allow_new: bool = True, is_sentence: bool = False):
    """PNG bytes, or None. Cached by the typed text, so each card is paid for once."""
    return card_for_ex(text, language, english, allow_new, is_sentence)[0]


def saved_card(text: str, language: str):
    """The drawn card kept for this word, or None. A drawn card is the teacher's chosen picture: it beats any library match."""
    key = hashlib.sha256(f"{language}:{text.strip().lower()}".encode()).hexdigest()
    try:
        with SessionLocal() as db:
            row = db.get(GeneratedImage, key)
            return row.png if row else None
    except Exception:
        return None


def card_for_ex(text: str, language: str, english: str, allow_new: bool = True, is_sentence: bool = False, redraw: bool = False, hint: str = ""):
    """(PNG bytes or None, drawn_now). drawn_now is True only when the model was called for this request."""
    global _table_ready
    key = hashlib.sha256(f"{language}:{text.strip().lower()}".encode()).hexdigest()
    try:
        if not _table_ready:
            GeneratedImage.__table__.create(bind=engine, checkfirst=True)
            _table_ready = True
        with SessionLocal() as db:
            row = None if redraw else db.get(GeneratedImage, key)
            if row:
                return row.png, False
    except Exception as e:
        print(f"Image cache error: {e}")
        return None, False  # without a cache every request would be billed again

    endpoint, api_key = os.getenv("AZURE_IMAGE_ENDPOINT"), os.getenv("AZURE_IMAGE_KEY")
    deployment = os.getenv("AZURE_IMAGE_DEPLOYMENT")
    if not (allow_new and endpoint and api_key and deployment):
        return None, False
    scene = describe_scene(english, is_sentence, hint)  # None if not configured or it fails: then the plain prompt is used
    try:
        res = requests.post(f"{endpoint.rstrip('/')}/openai/v1/images/generations",
                            headers={"api-key": api_key},
                            json={"model": deployment, "prompt": build_prompt(english, is_sentence, scene, hint), "size": "1024x1024",
                                  "quality": os.getenv("AZURE_IMAGE_QUALITY", "low")},
                            timeout=120)
        res.raise_for_status()
        raw = base64.b64decode(res.json()["data"][0]["b64_json"])
        img = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
        png = cv2.imencode(".png", cv2.resize(img, (512, 512), interpolation=cv2.INTER_AREA))[1].tobytes()
        with SessionLocal() as db:
            db.merge(GeneratedImage(key=key, text=text, language=language, png=png))
            db.commit()
        return png, True
    except Exception as e:
        print(f"Image generation error: {e}")
        return None, False
