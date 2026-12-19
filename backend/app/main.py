from fastapi.responses import JSONResponse
import threading
import re
import nltk
from typing import Optional
for _res, _pkg in (("taggers/averaged_perceptron_tagger_eng", "averaged_perceptron_tagger_eng"), ("corpora/cmudict", "cmudict")):
    try:
        nltk.data.find(_res)
    except LookupError:
        nltk.download(_pkg, quiet=True)
from fastapi import FastAPI, UploadFile, File, Form, Response, Request, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from faster_whisper import WhisperModel
import tempfile
import os
import uuid
import requests
from g2p_en import G2p
import epitran

from app.core.config import settings
from app.services.phoneme.svg import get_phoneme_card
from app.services.phoneme.drill import (
    get_acoustic_feedback, build_drill_sequence,
    detect_struggling_phonemes, should_enter_drill_mode,
    get_encouragement_message
)
from app.services.audio.processor import analyse_audio
from app.services.evaluation.scorer import build_attempt_result, compute_composite
from app.services.voice.tts import speak_word, speak, speak_intro
from app.services.image.matcher import get_image_for_phrase, is_colour_noun
from app.services.chat_cache import find_cached_answer, store_answer
from app.services.phoneme.translations import STATIC_TRANSLATIONS
from pydantic import BaseModel, Field
from app.services.session import make_session_token
from app.services import ratelimit
from app.services.access import require_access, require_login, has_consent, CONSENT_VERSION
from app.services.guards import resolve_child_id, require_owner, check_upload_size, parse_origins, MAX_BODY_BYTES
from app.services import azure_speech
from app.services.image.generator import card_for_ex, saved_card

# Library fallbacks that are often unrelated to what was typed.
UNTRUSTED_MATCHES = {"semantic", "web", "pixabay", "wikimedia", "pixabay_vector", "generated", "concept", "openmoji_tag"}

app = FastAPI(title="VaakSiddhi Autism", version="1.0.0")

from app.api.admin import router as admin_router
app.include_router(admin_router)


@app.on_event("startup")
def _init_billing_schema():
    from app.core.database import ensure_billing_columns
    try:
        ensure_billing_columns()
    except Exception as e:
        print(f"Billing schema check skipped/failed: {e}")

# CORS_ORIGINS="https://vaakify.manaslearning.com" limits browsers to our own site. Unset keeps the old "any site".
_CORS_ORIGINS = parse_origins(os.getenv("CORS_ORIGINS"))
if _CORS_ORIGINS == ["*"]:
    print("WARNING: CORS_ORIGINS is not set, so any website can call this API from a browser.", flush=True)
app.add_middleware(
    CORSMiddleware,
    allow_origins=_CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def _limit_body_size(request, call_next):
    """Refuse oversized uploads up front, before any of the body is read."""
    try:
        declared = int(request.headers.get("content-length", "0"))
    except ValueError:
        declared = 0
    if declared > MAX_BODY_BYTES:
        return JSONResponse(status_code=413, content={"error": "That upload is too large."})
    return await call_next(request)


def _limited(request, name, n, window=3600):
    """Per-visitor backstop for the public endpoints that cost CPU or call outside services.
    Returns a 429 response to send back, or None. The numbers are generous: a classroom can share one IP."""
    return ratelimit.enforce(request, name, per_ip=(n, window))

# Browsers report Content-Security-Policy violations here while the frontend policy is in report-only mode.
@app.post("/csp-report")
async def csp_report(request: Request):
    from app.services.csp_report import summarise_report
    if ratelimit.enforce(request, "csp-report", per_ip=(60, 3600)) is None:
        line = summarise_report((await request.body())[:4096])
        if line:
            print(f"CSP report: {line}")
    return Response(status_code=204)

print("Loading Whisper model...")
whisper = WhisperModel(settings.WHISPER_MODEL, device=settings.WHISPER_DEVICE, compute_type=settings.WHISPER_COMPUTE_TYPE, cpu_threads=int(os.getenv("CPU_THREADS", "2")))
print("Whisper loaded.")

import time as _time
_orig_transcribe = whisper.transcribe
def _timed_transcribe(*a, **k):
    t0 = _time.perf_counter()
    segs, info = _orig_transcribe(*a, **k)
    segs = list(segs)  # decoding happens while iterating
    print(f"[timing] whisper {_time.perf_counter() - t0:.2f}s", flush=True)
    return segs, info
whisper.transcribe = _timed_transcribe

@app.middleware("http")
async def _log_request_time(request, call_next):
    t0 = _time.perf_counter()
    resp = await call_next(request)
    print(f"[timing] {request.method} {request.url.path} {_time.perf_counter() - t0:.2f}s", flush=True)
    return resp

g2p = G2p()
epi_hindi = epitran.Epitran("hin-Deva")
epi_kannada = epitran.Epitran("kan-Knda")

def _warmup():
    t0 = _time.perf_counter()
    try:
        import numpy as np
        import importlib
        whisper.transcribe(np.zeros(16000, dtype="float32"), language="en", beam_size=1)
        g2p("cat")
        lang = os.getenv("WARMUP_PHONEME_LANG", "hindi")
        if lang != "none":
            import torch
            pe = importlib.import_module("app.phoneme_eval")
            model, _proc = pe._get_model(lang)
            with torch.inference_mode():
                model(torch.zeros(1, 16000))
        print(f"[warmup] done in {_time.perf_counter() - t0:.1f}s", flush=True)
    except Exception as e:
        print(f"[warmup] failed: {e!r}", flush=True)

_warmup()


# Common word dictionary for image lookup
WORD_DICT = {
    # Hindi
    "बिल्ली": "cat", "कुत्ता": "dog", "पक्षी": "bird", "मछली": "fish",
    "गाय": "cow", "हाथी": "elephant", "शेर": "lion", "बाघ": "tiger",
    "बंदर": "monkey", "खरगोश": "rabbit", "बतख": "duck", "मेंढक": "frog",
    "सेब": "apple", "केला": "banana", "आम": "mango", "चावल": "rice",
    "रोटी": "bread", "दूध": "milk", "अंडा": "egg", "पानी": "water",
    "संतरा": "orange", "अंगूर": "grape", "लाल": "red", "नीला": "blue",
    "हरा": "green", "पीला": "yellow", "नारंगी": "orange", "सफेद": "white",
    "काला": "black", "माँ": "mother", "पापा": "father", "बच्चा": "baby",
    "बहन": "sister", "भाई": "brother", "दादी": "grandmother", "दादा": "grandfather",
    "गेंद": "ball", "किताब": "book", "बैग": "bag", "कुर्सी": "chair",
    "मेज़": "table", "कप": "cup", "जूता": "shoe", "पेड़": "tree", "फूल": "flower",
    "दौड़ना": "run", "कूदना": "jump", "खाना": "eat", "पीना": "drink",
    "सोना": "sleep", "खेलना": "play", "चलना": "walk", "गाना": "sing",
    # Kannada
    "ಬೆಕ್ಕು": "cat", "ನಾಯಿ": "dog", "ಹಕ್ಕಿ": "bird", "ಮೀನು": "fish",
    "ಹಸು": "cow", "ಆನೆ": "elephant", "ಸಿಂಹ": "lion", "ಹುಲಿ": "tiger",
    "ಕೋತಿ": "monkey", "ಮೊಲ": "rabbit", "ಬಾತುಕೋಳಿ": "duck", "ಕಪ್ಪೆ": "frog",
    "ಸೇಬು": "apple", "ಬಾಳೆಹಣ್ಣು": "banana", "ಮಾವಿನಹಣ್ಣು": "mango", "ಅನ್ನ": "rice",
    "ರೊಟ್ಟಿ": "bread", "ಹಾಲು": "milk", "ಮೊಟ್ಟೆ": "egg", "ನೀರು": "water",
    "ಕಿತ್ತಳೆ": "orange", "ದ್ರಾಕ್ಷಿ": "grape", "ಕೆಂಪು": "red", "ನೀಲಿ": "blue",
    "ಹಸಿರು": "green", "ಹಳದಿ": "yellow", "ಬಿಳಿ": "white", "ಕಪ್ಪು": "black",
    "ಅಮ್ಮ": "mother", "ಅಪ್ಪ": "father", "ಮಗು": "baby", "ತಂಗಿ": "sister",
    "ಅಣ್ಣ": "brother", "ಅಜ್ಜಿ": "grandmother", "ತಾತ": "grandfather",
    "ಚೆಂಡು": "ball", "ಪುಸ್ತಕ": "book", "ಚೀಲ": "bag", "ಕುರ್ಚಿ": "chair",
    "ಮೇಜು": "table", "ಕಪ್": "cup", "ಚಪ್ಪಲಿ": "shoe", "ಮರ": "tree", "ಹೂವು": "flower",
    "ಓಡು": "run", "ಜಿಗಿ": "jump", "ತಿನ್ನು": "eat", "ಕುಡಿ": "drink",
    "ಮಲಗು": "sleep", "ಆಡು": "play", "ನಡೆ": "walk", "ಹಾಡು": "sing",
}


# Translation cache to avoid repeated API calls
_translation_cache = {}

# Google allows 5 requests a second, and one result screen asks for several
# phoneme cards at once, so space the calls out.
_google_lock = threading.Lock()
_google_last = 0.0
GOOGLE_MIN_GAP = 0.25

def _google_translate(text: str, lang_code: str) -> str:
    global _google_last
    from deep_translator import GoogleTranslator
    with _google_lock:
        wait = _google_last + GOOGLE_MIN_GAP - _time.monotonic()
        if wait > 0:
            _time.sleep(wait)
        _google_last = _time.monotonic()
    return GoogleTranslator(source="en", target=lang_code).translate(text)

def translate_to_language(text: str, language: str) -> str:
    """Translate text to target language using Google Translate (deep-translator)."""
    if language == "english" or not text:
        return text
    static = STATIC_TRANSLATIONS.get(language, {}).get(text)
    if static:
        return static
    cache_key = f"{language}:{text}"
    if cache_key in _translation_cache:
        return _translation_cache[cache_key]
    try:
        lang_code = "hi" if language == "hindi" else "kn"
        translated = _google_translate(text, lang_code)
        if translated and translated != text:
            _translation_cache[cache_key] = translated
            print(f"Translated: '{text}' -> '{translated}'")
            return translated
    except Exception as e:
        print(f"Translation error: {e}")
    return text

def word_to_english(word: str, language: str) -> str:
    """Translate a word to English for image lookup."""
    if language == "english":
        return word
    # Check dictionary first
    if word in WORD_DICT:
        translated = WORD_DICT[word]
        print(f"Dict translated '{word}' -> '{translated}'")
        return translated
    # Try MyMemory free translation API as fallback
    try:
        lang_code = "hi" if language == "hindi" else "kn"
        url = f"https://api.mymemory.translated.net/get?q={word}&langpair={lang_code}|en"
        res = requests.get(url, timeout=5)
        if res.status_code == 200:
            data = res.json()
            translated = data.get("responseData", {}).get("translatedText", "").lower().strip()
            if translated and translated != word:
                print(f"API translated '{word}' -> '{translated}'")
                return translated
    except Exception as e:
        print(f"Translation API error: {e}")
    return word

def get_phonemes(word: str, language: str) -> list:
    if language == "hindi":
        return list(epi_hindi.trans_list(word))
    if language == "kannada":
        return list(epi_kannada.trans_list(word))
    phones = g2p(word)
    return [p.rstrip("012") for p in phones if p.strip() and p not in [" ", ""]]

def apply_azure_english(result, audio_bytes, word, target_phonemes, acoustic_raw, condition):
    """Only applied when Azure's phonemes line up one-to-one with ours."""
    scores = azure_speech.english_phoneme_scores(azure_speech.to_wav(audio_bytes), word)
    if not scores or [p for p, _ in scores] != [p.upper() for p in target_phonemes]:
        print("Azure English check skipped: no matching phonemes")
        return
    matches = result.phoneme_scores.matches
    for m, (_, score) in zip(matches, scores):
        m.correct = score >= azure_speech.WEAK_BELOW
        m.detected = m.expected if m.correct else None
    accuracy = round(100 * sum(m.correct for m in matches) / max(len(matches), 1), 2)
    result.phoneme_scores.accuracy = accuracy
    result.composite_score = compute_composite(accuracy, acoustic_raw, condition)

def apply_confusable_checks(result, checks, target_phonemes, language, acoustic_raw, condition):
    """Fold the acoustic model's per-character verdicts into the phoneme matches.

    A verdict is about a sound, so it applies to every occurrence of that sound:
    both halves of त्त in कुत्ता, both द in दादा. A positive verdict can clear a
    spelling difference in Whisper's transcript (त heard as ट), but it can't
    fill in a sound that is missing from the transcript altogether.
    """
    from app.services.evaluation.scorer import _is_near_match
    matches = result.phoneme_scores.matches
    for check in checks:
        char_phonemes = get_phonemes(check["character"], language)
        if not char_phonemes:
            continue
        target_phone = char_phonemes[0]
        for idx, tp in enumerate(target_phonemes):
            if tp != target_phone:
                continue
            m = matches[idx]
            if check["correct"]:
                if m.detected and (m.detected == m.expected or _is_near_match(m.expected, m.detected)):
                    m.correct = True
                    m.detected = m.expected
            else:
                m.correct = False
                if check.get("predicted") != "target":
                    predicted_phonemes = get_phonemes(check["predicted"], language)
                    if predicted_phonemes:
                        m.detected = predicted_phonemes[0]

    # त्त is one long त, not two. The model can write the silent closure as a
    # neighbouring sound (कुत्ता -> कुदता), so if the release was heard right,
    # the other half is too. A half that is missing altogether stays wrong.
    for check in checks:
        c = check["character"]
        if not check["correct"] or f"{c}\u094d{c}" not in result.target_word and f"{c}\u0ccd{c}" not in result.target_word:
            continue
        phone = get_phonemes(c, language)[0]
        for i in range(len(matches) - 1):
            pair = matches[i:i + 2]
            if target_phonemes[i:i + 2] == [phone, phone] and any(m.correct for m in pair) and all(m.detected for m in pair):
                for m in pair:
                    m.correct, m.detected = True, m.expected

    credit = sum(
        1.0 if m.correct else (0.5 if m.detected and _is_near_match(m.expected, m.detected) else 0.0)
        for m in matches
    )
    accuracy = round((credit / max(len(matches), 1)) * 100, 2)
    result.phoneme_scores.accuracy = accuracy
    result.composite_score = compute_composite(accuracy, acoustic_raw, condition)


@app.on_event("startup")
async def startup_event():
    from app.services.voice.tts import warm_cache, precache_words, speak_intro, CHARACTERS
    import asyncio
    loop = asyncio.get_event_loop()
    loop.run_in_executor(None, warm_cache)
    COMMON_WORDS = [
        "ball", "cat", "dog", "sun", "tree", "fish", "bird", "house",
        "book", "cup", "bed", "car", "bus", "egg", "milk", "rice",
        "happy", "sad", "run", "jump", "eat", "sleep", "play", "sit",
        "red", "blue", "green", "big", "small", "one", "two", "three"
    ]
    loop.run_in_executor(None, precache_words, COMMON_WORDS)

    def cache_intros():
        for char in CHARACTERS:
            try:
                speak_intro(char)
                print(f"Intro cached: {char}")
            except Exception as e:
                print(f"Intro cache failed: {char} — {e}")

    loop.run_in_executor(None, cache_intros)


INTRO_LINES = {
    "BOLT": "Hi! I am Bolt, your brave space robot friend. Let us learn together!",
    "ZARA": "Hello! I am Zara, from planet Zorb. I love learning new words with you!",
    "NOVA": "Greetings. I am Nova, your calm and wise guide. Ready to begin?",
    "BEEP": "Beep beep! I am Beep, your tiny helper robot. Let us have fun learning!",
    "ECHO": "Hello there. I am Echo, an ancient computer from a distant galaxy. Shall we start?",
    "MIRA": "Hi friend! I am Mira, your friendly underwater robot. Let us explore words today!",
}

CHAR_VOICES = {
    "BOLT": ("af_heart", 0.9),
    "ZARA": ("af_heart", 1.1),
    "NOVA": ("af_heart", 0.85),
    "BEEP": ("af_heart", 1.2),
    "ECHO": ("af_heart", 0.8),
    "MIRA": ("af_heart", 1.05),
}

@app.get("/speak/intro/{character}")
def speak_intro_endpoint(request: Request, character: str):
    if (blocked := _limited(request, "speak", 900)):
        return blocked
    audio_bytes = speak_intro(character)
    return Response(content=audio_bytes, media_type="audio/wav")


@app.post("/translate")
def translate_word(
    request: Request,
    text: str = Form(..., max_length=200),
    target_language: str = Form(default="hindi"),
):
    """Translate an English word to the target language."""
    if (blocked := _limited(request, "translate", 300)):
        return blocked
    if target_language not in ("hindi", "kannada"):
        return {"translated": text}
    translated = translate_to_language(text, target_language)
    return {"translated": translated, "original": text, "language": target_language}

@app.get("/characters")
def get_characters_endpoint():
    return {"characters": list(INTRO_LINES.keys())}

@app.post("/speak/word")
def speak_word_endpoint(
    request: Request,
    word: str = Form(..., max_length=200),
    speed: float = Form(default=1.0),
    character: str = Form(default="BOLT"),
    language: str = Form(default="english")
):
    """Pronounce a word using the selected character's voice."""
    if (blocked := _limited(request, "speak", 900)):
        return blocked
    from app.services.voice.tts import speak_word
    audio_bytes = speak_word(word, speed=speed, character=character, language=language)
    return Response(content=audio_bytes, media_type="audio/wav")



@app.get("/speak/phoneme/{phoneme}")
def speak_phoneme_endpoint(
    request: Request,
    phoneme: str,
    character: str = "BOLT",
    speed: float = 1.0,
    language: str = "english",
):
    """Isolated phoneme sound, for click-and-hear phoneme practice."""
    if (blocked := _limited(request, "speak", 900)):
        return blocked
    from app.services.voice.tts import speak_phoneme
    audio_bytes = speak_phoneme(phoneme, character=character, speed=speed, language=language)
    return Response(content=audio_bytes, media_type="audio/wav")


@app.get("/health")
def health():
    """Cheap liveness check for Azure's probes and uptime monitors. Touches no database or model."""
    return {"ok": True}


@app.get("/")
def root():
    return {"status": "VaakSiddhi Autism backend running", "version": "1.0.0"}

@app.post("/phonemes")
def phonemes(request: Request, word: str = Form(..., max_length=200), language: str = Form(default="english")):
    if (blocked := _limited(request, "phonemes", 600)):
        return blocked
    phones = get_phonemes(word, language)
    return {"word": word, "phonemes": phones, "language": language}

@app.post("/speak")
def speak_endpoint(request: Request, text: str = Form(..., max_length=500), character: str = Form(default="BOLT"), mood: str = Form(default="default"), speed: float = Form(default=1.0), language: str = Form(default="english")):
    if (blocked := _limited(request, "speak", 900)):
        return blocked
    audio_bytes = speak(text, character, mood, speed, language=language)
    return Response(content=audio_bytes, media_type="audio/wav")

@app.post("/image")
def image_endpoint(request: Request, phrase: str = Form(..., max_length=200)):
    if (blocked := _limited(request, "image-lookup", 300)):
        return blocked
    result = get_image_for_phrase(phrase)
    if not result["found"]:
        return {"found": False, "phrase": phrase}
    return {
        "found": True,
        "matched_word": result.get("matched_word"),
        "match_type": result.get("match_type"),
        "confidence": result.get("confidence", 100),
        "image_base64": __import__("base64").b64encode(result["image_bytes"]).decode(),
        "images": [
            {**img, "label": word, "image_base64": __import__("base64").b64encode(img["image_bytes"]).decode(), "image_bytes": None, "image_base64_2": __import__("base64").b64encode(img["image_bytes_2"]).decode() if img.get("image_bytes_2") else None, "image_bytes_2": None}
            for img in result.get("images", [])
        ]
    }

@app.post("/compare")
def compare(
    account: dict = Depends(require_access),
    audio: UploadFile = File(...),
    target_word: str = Form(...),
    language: str = Form(default="english"),
    condition: str = Form(default="autism"),
    attempt_number: int = Form(default=1),
    session_id: str = Form(default=None),
    child_id: str = Form(default=None),
    character: str = Form(default="BOLT"),
):
    session_id = session_id or str(uuid.uuid4())
    child_id = resolve_child_id(account, child_id)
    check_upload_size(audio)

    import subprocess
    raw = tempfile.NamedTemporaryFile(delete=False, suffix=".webm")
    raw.write(audio.file.read())
    raw.close()
    tmp_wav = tempfile.NamedTemporaryFile(delete=False, suffix=".wav")
    tmp_wav.close()
    subprocess.run(["ffmpeg", "-y", "-i", raw.name, "-ar", "16000", "-ac", "1", "-af", "volume=3.0,highpass=f=100,lowpass=f=3000", tmp_wav.name], capture_output=True)
    clean_path = tmp_wav.name + ".clean.wav"
    subprocess.run(["ffmpeg", "-y", "-i", raw.name, "-ar", "16000", "-ac", "1", clean_path], capture_output=True)
    os.unlink(raw.name)
    tmp_path = tmp_wav.name

    try:
        # Nothing but silence/noise? Say so now instead of running Whisper and the
        # scoring models on it (the slow part) and handing back a confusing score.
        try:
            import librosa
            from app.services.audio.vad import speech_seconds, MIN_SPEECH_SECONDS
            y_check, sr_check = librosa.load(tmp_path, sr=16000, mono=True)
            heard = speech_seconds(y_check, sr_check)
            if heard is not None and heard < MIN_SPEECH_SECONDS:
                return {"no_speech": True, "speech_seconds": round(heard, 2)}
        except Exception as e:
            print(f"Speech pre-check skipped: {e}")  # fail open: evaluate as before

        whisper_lang = "hi" if language == "hindi" else "kn" if language == "kannada" else "en"
        segments, _ = whisper.transcribe(tmp_path, language=whisper_lang, condition_on_previous_text=False, beam_size=1, temperature=0.0)
        transcript = " ".join([s.text.strip() for s in segments]).strip().lower()
        target_phonemes = get_phonemes(target_word, language)
        detected_phonemes = get_phonemes(transcript, language) if transcript else []
        acoustic_raw = analyse_audio(tmp_path, transcript)

        confusable_phoneme_check = None
        if language in ("hindi", "kannada"):
            from app.phoneme_eval import hear_and_check
            try:
                transcript_heard, confusable_phoneme_check = hear_and_check(clean_path, target_word, language)
                transcript = transcript_heard or transcript
                detected_phonemes = get_phonemes(transcript, language) if transcript else []
            except Exception as e:
                print(f"Confusable phoneme check error: {e}")
        result = build_attempt_result(
            session_id=session_id,
            child_id=child_id,
            target_word=target_word,
            target_phonemes=target_phonemes,
            transcript=transcript,
            detected_phonemes=detected_phonemes,
            acoustic_raw=acoustic_raw,
            attempt_number=attempt_number,
            condition=condition,
            character=character,
        )

        # Override Whisper-derived phoneme correctness with the dedicated
        # confusable-phoneme model's verdict, since it's specifically more
        # reliable for these known-tricky sound pairs than open transcription.
        if confusable_phoneme_check:
            apply_confusable_checks(result, confusable_phoneme_check, target_phonemes, language, acoustic_raw, condition)
        return result
    finally:
        os.unlink(tmp_path)
        if os.path.exists(clean_path):
            os.unlink(clean_path)


@app.post("/evaluate-sentence")
def evaluate_sentence(
    request: Request,
    account: dict = Depends(require_access),
    audio: UploadFile = File(...),
    target_word: str = Form(...),
    language: str = Form(default="english"),
    child_id: str = Form(default=None),
    character: str = Form(default="BOLT"),
):
    blocked = ratelimit.enforce(request, "sentence", per_ip=(120, 3600))
    if blocked:
        return blocked
    child_id = resolve_child_id(account, child_id)
    check_upload_size(audio)
    if not azure_speech.configured():
        return JSONResponse(status_code=503, content={"error": "Sentence scoring is not set up yet."})
    try:
        locale = azure_speech.LOCALES.get(language, "en-IN")
        best = azure_speech.assess(azure_speech.to_wav(audio.file.read()), target_word[:200], locale)
    except Exception as e:
        print(f"Sentence evaluation error: {e}")
        return JSONResponse(status_code=502, content={"error": "Could not score that. Please try again."})
    if not best:
        return {"no_speech": True}
    result = azure_speech.sentence_result(best)
    try:
        from app.services.progress import log_attempt
        log_attempt(child_id, target_word[:200], language, character, result["composite_score"])
    except Exception as e:
        print(f"Progress log error: {e}")
    return result


_PLAN_CACHE = {}  # (language, word) -> (time, plan): the picture lookup /picture-plan already did, reused by /input-word


def _check_typed_word(request, text, word, language, is_sentence, redraw):
    """(word, None) to carry on, possibly with a Hinglish word turned into native script; (word, reply) to stop.
    A made-up word stops before any voice or picture is made, so it costs nothing. English words are checked
    whether typed or spoken (`text` empty means the word came from the microphone); Hindi and Kannada are
    typed only, because the speech model hears them as approximate English letters."""
    if is_sentence or redraw == "1":
        return word, None
    if language == "english":
        from app.services import dictionary
        if not dictionary.is_known(word):
            return word, {"word_not_found": True, "word": word, "suggestions": dictionary.suggest(word)}
    elif text and language in ("hindi", "kannada") and ratelimit.enforce(request, "word-check", per_ip=(240, 3600)) is None:
        # If the check cannot run (model not set up, error, rate limit) the word goes through unchanged.
        from app.services import indic_check
        verdict = indic_check.check(word, language, WORD_DICT)
        if verdict and verdict["status"] == "ok":
            return verdict["word"], None
        if verdict:
            return word, {"word_not_found": True, "word": word, "suggestions": verdict["suggestions"]}
    return word, None


def _picture_plan(word, language, is_sentence, curated, redraw=False):
    """Find the picture for a word and say whether a new one will have to be drawn."""
    key = (language, word)
    if not redraw:
        hit = _PLAN_CACHE.pop(key, None)
        if hit and _time.time() - hit[0] < 120:
            return hit[1]
    english_word = word_to_english(word, language)
    image_result = {"found": False, "image_bytes": None, "images": []}
    trusted = False
    saved = None if redraw else saved_card(word, language)
    if saved:
        # A picture drawn for this word (or redrawn by the teacher) always beats a library match, which may be the wrong one.
        card = {"label": word, "image_bytes": saved, "match_type": "ai_generated", "pair": False}
        image_result = {"found": True, "image_bytes": saved, "matched_word": word, "images": [card]}
        trusted = True
    else:
        # A colour and a noun ("yellow dog") is not a sentence: it gets a swatch beside the plain picture, free and instant.
        if not is_sentence or is_colour_noun(english_word):
            image_result = get_image_for_phrase(english_word)
        trusted = any(img.get("match_type") not in UNTRUSTED_MATCHES for img in image_result.get("images", []))
    if redraw:
        trusted = False
    drawing_set_up = all(os.getenv(k) for k in ("AZURE_IMAGE_ENDPOINT", "AZURE_IMAGE_KEY", "AZURE_IMAGE_DEPLOYMENT"))
    will_draw = (not trusted) and not (is_sentence and curated) and drawing_set_up
    return {"english_word": english_word, "image_result": image_result, "trusted": trusted, "will_draw": will_draw}


@app.post("/picture-plan")
def picture_plan(
    request: Request,
    account: dict = Depends(require_access),
    text: str = Form(..., max_length=500),
    language: str = Form(default="english"),
    curated: str = Form(default=""),
):
    """Tells the app, before the slow part, whether a new picture will be drawn, so the drawing scene only
    appears when one really is. The lookup it does is kept for the /input-word call that follows."""
    if _limited(request, "picture-plan", 600):
        return {"will_draw": False}
    word = text.strip().lower()[:200]
    is_sentence = len(word.split()) > 1
    word, rejected = _check_typed_word(request, text, word, language, is_sentence, "")
    if rejected:
        return {"will_draw": False}
    plan = _picture_plan(word, language, is_sentence, curated == "1")
    _PLAN_CACHE[(language, word)] = (_time.time(), plan)
    if len(_PLAN_CACHE) > 200:
        _PLAN_CACHE.pop(next(iter(_PLAN_CACHE)), None)
    return {"will_draw": plan["will_draw"]}


@app.post("/input-word")
def input_word(
    request: Request,
    account: dict = Depends(require_access),
    text: str = Form(default=None, max_length=500),
    audio: UploadFile = File(default=None),
    language: str = Form(default="english"),
    character: str = Form(default="BOLT"),
    mood: str = Form(default="instruction"),
    redraw: str = Form(default=""),   # "1" draws the picture again, replacing the saved one (the "wrong picture?" button)
    hint: str = Form(default=""),     # with redraw: what the teacher says the picture should show
    curated: str = Form(default=""),  # "1" when the app already shows a hand-picked picture set for this sentence
):
    """
    Therapist inputs a word — either as text or voice.
    Returns: phonemes + character audio + image.
    """
    if (blocked := _limited(request, "input-word", 600)):
        return blocked
    if audio:
        check_upload_size(audio)
    # Step 1: get the word
    if text:
        word = text.strip().lower()
    elif audio:
        with tempfile.NamedTemporaryFile(delete=False, suffix=".wav") as tmp:
            tmp.write(audio.file.read())
            tmp_path = tmp.name
        try:
            segments, _ = whisper.transcribe(tmp_path, language="en", condition_on_previous_text=False, beam_size=1, temperature=0.0, initial_prompt="A single English word spoken clearly. Indian English accent.")
            word = " ".join([s.text.strip() for s in segments]).strip().lower()
        finally:
            os.unlink(tmp_path)
    else:
        return {"error": "Provide either text or audio"}

    word = word[:200]
    is_sentence = len(word.split()) > 1

    word, rejected = _check_typed_word(request, text, word, language, is_sentence, redraw)
    if rejected:
        return rejected

    # Step 2: get phonemes (sentences are scored word by word instead)
    phonemes = [] if is_sentence else get_phonemes(word, language)

    # Step 3: generate character audio
    prompt = word if is_sentence else f"The word is. {word}. {word}."
    audio_bytes = speak(prompt, character, mood, language=language)

    # Step 4: get image
    plan = _picture_plan(word, language, is_sentence, curated == "1", redraw == "1")
    english_word, image_result, trusted = plan["english_word"], plan["image_result"], plan["trusted"]
    drawn_now = False
    if not trusted and not (is_sentence and curated == "1"):
        # Image models cost money, so new cards are limited per visitor.
        # Three caps, all counted only when a new picture is really about to be drawn: per visitor (30/hour),
        # per account (IMAGE_PER_ACCOUNT_DAILY, default 40/day) and for the whole service (IMAGE_DAILY_CAP, default 500/day).
        allow_new = (
            ratelimit.enforce(request, "image-gen", per_ip=(30, 3600)) is None
            and ratelimit.hit(f"image-gen:acct:{account['id']}", int(os.getenv("IMAGE_PER_ACCOUNT_DAILY", "40")), 86400)
            and ratelimit.hit("image-gen:global", int(os.getenv("IMAGE_DAILY_CAP", "500")), 86400)
        )
        png, drawn_now = card_for_ex(word, language, english_word, allow_new, is_sentence, redraw == "1", hint[:200] if redraw == "1" else "")
        if png:
            card = {"label": word, "image_bytes": png, "match_type": "ai_generated", "pair": False}
            image_result = {"found": True, "image_bytes": png, "matched_word": word, "images": [card]}

    images = []
    for img in image_result.get("images", []):
        if img.get("image_bytes"):
            images.append({**img, "image_base64": __import__("base64").b64encode(img["image_bytes"]).decode(), "image_bytes": None, "image_base64_2": __import__("base64").b64encode(img["image_bytes_2"]).decode() if img.get("image_bytes_2") else None, "image_bytes_2": None})
    return {
        "word": word,
        "is_sentence": is_sentence,
        "english_word": english_word,
        "phonemes": phonemes,
        "language": language,
        "character_audio_base64": __import__("base64").b64encode(audio_bytes).decode(),
        "image_found": image_result["found"],
        "image_generated": drawn_now,
        "image_base64": __import__("base64").b64encode(image_result["image_bytes"]).decode() if image_result.get("image_bytes") else None,
        "matched_word": image_result.get("matched_word"),
        "images": images,
    }


@app.get("/progress/{child_id}")
def get_child_progress(child_id: str, days: int = 30, account: dict = Depends(require_login)):
    from app.services.progress import get_progress
    require_owner(account, child_id)
    days = max(1, min(days, 365))
    try:
        return {"success": True, **get_progress(child_id, days)}
    except Exception as e:
        print(f"Progress fetch error: {e}")
        return {"success": False, "error": "Could not load progress right now."}


@app.post("/evaluate")
def evaluate(
    account: dict = Depends(require_access),
    audio: UploadFile = File(...),
    target_word: str = Form(...),
    language: str = Form(default="english"),
    condition: str = Form(default="autism"),
    attempt_number: int = Form(default=1),
    session_id: str = Form(default=None),
    child_id: str = Form(default=None),
    character: str = Form(default="BOLT"),
    attempt_history: str = Form(default="[]"),
    ui_language: str = Form(default=None),  # language of feedback; `language` is what is practised
):
    """
    Full evaluation endpoint with drill mode detection,
    acoustic feedback, and encouragement.
    """
    import json
    session_id = session_id or str(uuid.uuid4())
    child_id = resolve_child_id(account, child_id)
    check_upload_size(audio)
    history = json.loads(attempt_history)

    import subprocess
    raw = tempfile.NamedTemporaryFile(delete=False, suffix=".webm")
    audio_bytes = audio.file.read()
    raw.write(audio_bytes)
    raw.close()
    tmp_wav = tempfile.NamedTemporaryFile(delete=False, suffix=".wav")
    tmp_wav.close()
    subprocess.run(["ffmpeg", "-y", "-i", raw.name, "-ar", "16000", "-ac", "1", "-af", "highpass=f=100,volume=3.0,alimiter=limit=0.95", tmp_wav.name], capture_output=True)
    clean_path = tmp_wav.name + ".clean.wav"
    subprocess.run(["ffmpeg", "-y", "-i", raw.name, "-ar", "16000", "-ac", "1", clean_path], capture_output=True)
    os.unlink(raw.name)
    tmp_path = tmp_wav.name

    try:
        # Hindi/Kannada: transcribe with the language's acoustic model. Whisper
        # guesses badly on a single short word (कुत्ता came out as घट्टा).
        transcript, confusable_phoneme_check = "", None
        if language in ("hindi", "kannada"):
            from app.phoneme_eval import hear_and_check
            try:
                transcript, confusable_phoneme_check = hear_and_check(clean_path, target_word, language)
            except Exception as e:
                print(f"Confusable phoneme check error: {e}")
        if not transcript:  # English, or the model failed
            whisper_lang = "hi" if language == "hindi" else "kn" if language == "kannada" else "en"
            segments, _ = whisper.transcribe(tmp_path, language=whisper_lang, condition_on_previous_text=False, beam_size=1, temperature=0.0)
            transcript = " ".join([s.text.strip() for s in segments]).strip().lower()
        # Whisper adds punctuation ("tova!"); it must not be scored as a sound. Only punctuation
        # and symbols go: vowel signs in Hindi/Kannada are marks, not punctuation, and stay.
        import unicodedata
        transcript = "".join(ch for ch in transcript if unicodedata.category(ch)[0] not in ("P", "S")).strip()
        if language == "english":
            from app.services.evaluation.variants import accept_variant
            transcript = accept_variant(target_word, transcript)
        print(f"Heard '{transcript}' for target '{target_word}'")
        target_phonemes = get_phonemes(target_word, language)
        detected_phonemes = get_phonemes(transcript, language) if transcript else []
        acoustic_raw = analyse_audio(tmp_path, transcript)

        result = build_attempt_result(
            session_id=session_id,
            child_id=child_id,
            target_word=target_word,
            target_phonemes=target_phonemes,
            transcript=transcript,
            detected_phonemes=detected_phonemes,
            acoustic_raw=acoustic_raw,
            attempt_number=attempt_number,
            condition=condition,
            character=character,
        )

        # Override Whisper-derived phoneme correctness with the dedicated
        # confusable-phoneme model's verdict, since it's specifically more
        # reliable for these known-tricky sound pairs than open transcription.
        if confusable_phoneme_check:
            apply_confusable_checks(result, confusable_phoneme_check, target_phonemes, language, acoustic_raw, condition)
        elif language == "english" and azure_speech.configured():
            try:
                apply_azure_english(result, audio_bytes, target_word, target_phonemes, acoustic_raw, condition)
            except Exception as e:
                print(f"Azure English check error: {e}")

        result_dict = result.dict()
        history.append(result_dict)

        try:
            from app.services.progress import log_attempt
            log_attempt(child_id, target_word, language, character, result.composite_score)
        except Exception as e:
            print(f"Progress log error: {e}")

        # Acoustic feedback
        acoustic_tips = get_acoustic_feedback(acoustic_raw, condition)

        # Encouragement + next action
        encouragement = get_encouragement_message(
            result.composite_score, attempt_number, condition, language=ui_language or language
        )

        # Drill mode detection
        enter_drill = should_enter_drill_mode(history)
        drill_sequence = []
        if enter_drill:
            struggling = detect_struggling_phonemes(history)
            drill_sequence = build_drill_sequence(struggling, condition)

        # Generate character response audio
        response_audio = speak(encouragement["message"], character, encouragement["mood"], language=ui_language or language)

        # Translate feedback and tips
        if result_dict.get("feedback"):
            result_dict["feedback"] = translate_to_language(result_dict["feedback"], ui_language or language)
        acoustic_tips = [
            {**tip, "tip": translate_to_language(tip.get("tip", ""), ui_language or language)}
            for tip in acoustic_tips
        ]

        return {
            **result_dict,
            "acoustic_tips": acoustic_tips,
            "encouragement": encouragement,
            "enter_drill_mode": enter_drill,
            "drill_sequence": drill_sequence,
            "character_response_audio": __import__("base64").b64encode(response_audio).decode(),
            "confusable_phoneme_check": confusable_phoneme_check,
        }

    finally:
        os.unlink(tmp_path)
        if os.path.exists(clean_path):
            os.unlink(clean_path)


# Load knowledge base once at import time
_KB_PATH = os.path.join(os.path.dirname(__file__), "data", "knowledge_base.md")
with open(_KB_PATH, "r", encoding="utf-8") as _f:
    KNOWLEDGE_BASE = _f.read()

CHAT_SYSTEM_PROMPT_TEMPLATE = """You are {name}, a friendly character in VaakSiddhi, a speech therapy app for children. Help children (and sometimes their therapists/parents) with questions about the app and speech practice. Keep responses short (1-3 sentences), warm, and child-friendly unless the question is clearly from an adult/professional. Always encourage.

Use the following knowledge about the app and speech therapy to answer accurately:

{knowledge_base}
"""

class ChatRequest(BaseModel):
    message: str = Field(max_length=500)
    character: str = "BOLT"
    language: str = "english"


class SignupRequest(BaseModel):
    name: str
    email: str
    password: str
    mobile: Optional[str] = None
    code: Optional[str] = None  # SMS code; absent on the first call, which sends it


class LoginRequest(BaseModel):
    email: str
    password: str


class ProfileUpdateRequest(BaseModel):
    account_id: str
    character: str = None
    language: str = None


class ChangeEmailRequest(BaseModel):
    account_id: str
    new_email: str
    password: str


class DeleteAccountRequest(BaseModel):
    account_id: str
    password: str


def _profile_gaps(account: dict) -> dict:
    """What an account still needs before it satisfies "email AND verified phone"."""
    has_mobile = bool(account.get("mobile")) and (bool(account.get("mobile_verified")) or not settings.REQUIRE_PHONE_VERIFICATION)
    return {
        "mobile": account.get("mobile"),
        "needs_mobile": not has_mobile,
        "needs_email": not account.get("email"),
        "needs_consent": not has_consent(account),
        "consent_version": CONSENT_VERSION,
    }


class ConsentRequest(BaseModel):
    token: str
    version: str


@app.post("/auth/consent")
def auth_consent(req: ConsentRequest):
    """A parent/guardian agrees to recording processing and the privacy policy."""
    from app.services.auth import record_consent

    account = _authed_account(req.token)
    if not account:
        return _SESSION_EXPIRED
    if req.version != CONSENT_VERSION:
        return {"success": False, "error": "The consent text has changed. Please refresh the page and try again."}
    updated = record_consent(account["id"], CONSENT_VERSION)
    if not updated:
        return {"success": False, "error": "Account not found."}
    return _account_auth_response(updated)


@app.post("/auth/signup")
def auth_signup(req: SignupRequest, request: Request):
    """Two-step when REQUIRE_PHONE_VERIFICATION is on: the first call validates
    everything and texts a code (response has needs_phone_code); the second call
    repeats the same fields plus `code`, and only then is the account created."""
    from sqlalchemy.exc import IntegrityError
    from app.services.auth import (
        get_account_by_email, create_account, is_valid_email, get_trial_status,
        get_account_by_mobile, normalize_mobile,
    )

    # Every new account starts a free trial, so cap how many one visitor can start (a school may share an IP).
    if (blocked := ratelimit.enforce(request, "signup", per_ip=(30, 3600))):
        return blocked

    name = req.name.strip()
    email = req.email.strip().lower()
    password = req.password
    mobile = normalize_mobile(req.mobile)
    code = (req.code or "").strip()

    if not name or not email or not password or not (req.mobile or "").strip():
        return {"success": False, "error": "Name, email, mobile number, and password are required."}
    if not is_valid_email(email):
        return {"success": False, "error": "Please enter a valid email address."}
    if not mobile:
        return {"success": False, "error": "Please enter a valid mobile number with country code, e.g. +91 98765 43210."}
    if len(password) < 6:
        return {"success": False, "error": "Password should be at least 6 characters."}

    try:
        existing = get_account_by_email(email)
        existing_mobile = get_account_by_mobile(mobile)
    except Exception as e:
        print(f"Signup lookup error: {e}")
        return {"success": False, "error": "Sign up is temporarily unavailable. Please try again shortly."}

    if existing:
        return {"success": False, "error": "An account with that email already exists. Try signing in instead."}
    if existing_mobile:
        return {"success": False, "error": "An account with that mobile number already exists. Try signing in instead."}

    mobile_verified = False
    if settings.REQUIRE_PHONE_VERIFICATION:
        from app.services.phone_otp import send_phone_otp, check_phone_otp

        if not code:
            # Checked only after every validation above passes, so duplicates and typos never cost an SMS.
            blocked = ratelimit.enforce(request, "phone-send", mobile, per_ip=(20, 3600), per_id=(3, 3600), per_id_extra=(6, 86400))
            if blocked:
                return blocked
            try:
                send_phone_otp(mobile)
            except RuntimeError as e:
                return {"success": False, "error": str(e)}
            except Exception as e:
                print(f"Signup SMS send error: {e}")
                return {"success": False, "error": "Could not send the verification code. Please try again."}
            return {"success": False, "needs_phone_code": True, "mobile": mobile}

        blocked = ratelimit.enforce(request, "phone-check", mobile, per_ip=(60, 600), per_id=(8, 600))
        if blocked:
            return blocked
        try:
            approved = check_phone_otp(mobile, code)
        except RuntimeError as e:
            return {"success": False, "error": str(e)}
        except Exception as e:
            print(f"Signup SMS check error: {e}")
            return {"success": False, "error": "Could not verify the code. Please try again."}
        if not approved:
            return {"success": False, "needs_phone_code": True, "mobile": mobile, "error": "Incorrect or expired code."}
        mobile_verified = True

    try:
        account = create_account(name, email, password, mobile=mobile, mobile_verified=mobile_verified)
    except IntegrityError:
        return {"success": False, "error": "An account with that email or mobile number already exists. Try signing in instead."}
    except Exception as e:
        print(f"Signup create error: {e}")
        return {"success": False, "error": "Could not create your account. Please try again."}

    from app.services.email_otp import issue_otp
    try:
        issue_otp(email, name)
    except Exception as e:
        print(f"OTP send error: {e}")
        # Account exists but email failed to send — don't block signup, they can request a resend

    trial = get_trial_status(account)
    return {
        "success": True,
        "account_id": account["id"],
        "name": account["name"],
        "email": account["email"],
        "character": None,
        "language": None,
        "trial_status": trial["status"],
        "trial_days_remaining": trial["days_remaining"],
        "needs_verification": settings.REQUIRE_EMAIL_VERIFICATION,
        "session_token": None if settings.REQUIRE_EMAIL_VERIFICATION else make_session_token(account["id"]),
        **_profile_gaps(account),
    }


class SendOtpRequest(BaseModel):
    email: str


class VerifyOtpRequest(BaseModel):
    email: str
    code: str


@app.post("/auth/send-email-otp")
def send_email_otp(req: SendOtpRequest, request: Request):
    from app.services.auth import get_account_by_email
    from app.services.email_otp import issue_otp

    email = req.email.strip().lower()
    blocked = ratelimit.enforce(request, "email-send", email, per_ip=(20, 3600), per_id=(5, 3600))
    if blocked:
        return blocked
    try:
        account = get_account_by_email(email)
    except Exception as e:
        print(f"OTP lookup error: {e}")
        return {"success": False, "error": "Could not send code right now. Please try again shortly."}

    if not account:
        return {"success": False, "error": "No account found with that email."}

    try:
        issue_otp(email, account["name"])
    except Exception as e:
        print(f"OTP send error: {e}")
        return {"success": False, "error": "Could not send the verification email. Please try again."}

    return {"success": True}


@app.post("/auth/verify-email-otp")
def verify_email_otp(req: VerifyOtpRequest, request: Request):
    from app.services.email_otp import verify_otp
    from app.services.auth import get_account_by_email, get_trial_status

    email = req.email.strip().lower()
    # A 6-digit code is only 1M possibilities, so cap guesses per address.
    blocked = ratelimit.enforce(request, "email-check", email, per_ip=(60, 600), per_id=(8, 600))
    if blocked:
        return blocked
    success, error = verify_otp(email, req.code.strip())
    if not success:
        return {"success": False, "error": error}

    account = get_account_by_email(email)
    trial = get_trial_status(account)
    return {
        "success": True,
        "account_id": account["id"],
        "name": account["name"],
        "email": account["email"],
        "character": account["character"],
        "language": account["language"],
        "trial_status": trial["status"],
        "trial_days_remaining": trial["days_remaining"],
        "session_token": make_session_token(account["id"]),
        **_profile_gaps(account),
    }


@app.post("/auth/login")
def auth_login(req: LoginRequest, request: Request):
    from app.services.auth import get_account_by_email, verify_password, get_trial_status

    email = req.email.strip().lower()
    password = req.password
    blocked = ratelimit.enforce(request, "login", email, per_ip=(100, 600), per_id=(10, 600))
    if blocked:
        return blocked

    if not email or not password:
        return {"success": False, "error": "Email and password are required."}

    try:
        account = get_account_by_email(email)
    except Exception as e:
        print(f"Login lookup error: {e}")
        return {"success": False, "error": "Login is temporarily unavailable. Please try again shortly."}

    if not account or not account.get("password_hash"):
        return {"success": False, "error": "No account found with that email."}

    if not verify_password(password, account["password_hash"]):
        return {"success": False, "error": "Incorrect password."}

    if settings.REQUIRE_EMAIL_VERIFICATION and not account.get("email_verified"):
        return {"success": False, "error": "Please verify your email first.", "needs_verification": True, "email": account["email"]}

    trial = get_trial_status(account)
    return {
        "success": True,
        "account_id": account["id"],
        "name": account["name"],
        "email": account["email"],
        "character": account["character"],
        "language": account["language"],
        "trial_status": trial["status"],
        "trial_days_remaining": trial["days_remaining"],
        "session_token": make_session_token(account["id"]),
        **_profile_gaps(account),
    }


@app.post("/auth/profile")
def auth_update_profile(req: ProfileUpdateRequest, account: dict = Depends(require_login)):
    from app.services.auth import update_account_profile
    require_owner(account, req.account_id)
    try:
        updated = update_account_profile(req.account_id, character=req.character, language=req.language)
        return {"success": True, "profile": updated}
    except Exception as e:
        print(f"Profile update error: {e}")
        return {"success": False, "error": "Could not save your selection."}


@app.post("/auth/change-email")
def auth_change_email(req: ChangeEmailRequest, request: Request, account: dict = Depends(require_login)):
    from app.services.auth import change_email
    from app.services.email_otp import issue_otp

    require_owner(account, req.account_id)
    # This checks the password, so it must not be a free place to guess one.
    if (blocked := ratelimit.enforce(request, "change-email", account["id"], per_id=(8, 600))):
        return blocked

    success, error, account = change_email(req.account_id, req.new_email, req.password)
    if not success:
        return {"success": False, "error": error}

    try:
        issue_otp(account["email"], account["name"])
    except Exception as e:
        print(f"OTP send error: {e}")

    return {"success": True, "email": account["email"], "needs_verification": True}


@app.post("/auth/delete-account")
def auth_delete_account(req: DeleteAccountRequest, request: Request, account: dict = Depends(require_login)):
    from app.services.auth import delete_account

    require_owner(account, req.account_id)
    if (blocked := ratelimit.enforce(request, "delete-account", account["id"], per_id=(8, 600))):
        return blocked

    success, error = delete_account(req.account_id, req.password)
    if not success:
        return {"success": False, "error": error}
    return {"success": True}


def _account_auth_response(account: dict, is_new: bool = False) -> dict:
    """Shared response shape for Google/phone sign-in, matching /auth/login
    and /auth/signup so the frontend's existing handleLogin(data, isNew)
    works unchanged regardless of which auth method was used."""
    from app.services.auth import get_trial_status
    trial = get_trial_status(account)
    return {
        "success": True,
        "account_id": account["id"],
        "name": account["name"],
        "email": account["email"],
        "mobile": account["mobile"],
        "character": account["character"],
        "language": account["language"],
        "trial_status": trial["status"],
        "trial_days_remaining": trial["days_remaining"],
        "subscription_plan": account.get("subscription_plan"),
        "subscription_expires_at": account.get("subscription_expires_at"),
        "is_new": is_new,
        "session_token": make_session_token(account["id"]),
        **_profile_gaps(account),
    }


class GoogleAuthRequest(BaseModel):
    credential: str  # the ID token from @react-oauth/google


@app.post("/auth/google")
def auth_google(req: GoogleAuthRequest):
    from app.services.google_auth import verify_google_token
    from app.services.auth import get_or_create_google_account

    try:
        info = verify_google_token(req.credential)
    except RuntimeError as e:
        return {"success": False, "error": str(e)}
    except Exception as e:
        print(f"Google token verify error: {e}")
        return {"success": False, "error": "Could not verify your Google sign-in. Please try again."}

    if not info["email_verified"]:
        return {"success": False, "error": "That Google account's email address isn't verified."}

    try:
        account, is_new = get_or_create_google_account(info["name"], info["email"], info["google_id"])
    except Exception as e:
        print(f"Google auth error: {e}")
        return {"success": False, "error": "Sign-in with Google is temporarily unavailable. Please try again shortly."}

    return _account_auth_response(account, is_new)


class SendPhoneOtpRequest(BaseModel):
    mobile: str


class VerifyPhoneOtpRequest(BaseModel):
    mobile: str
    code: str
    name: Optional[str] = None  # required only the first time a new number verifies


@app.post("/auth/send-phone-otp")
def send_phone_otp_endpoint(req: SendPhoneOtpRequest, request: Request):
    from app.services.phone_otp import send_phone_otp
    from app.services.auth import normalize_mobile

    mobile = normalize_mobile(req.mobile)
    if not mobile:
        return {"success": False, "error": "Please enter a valid mobile number with country code, e.g. +91 98765 43210."}

    blocked = ratelimit.enforce(request, "phone-send", mobile, per_ip=(20, 3600), per_id=(3, 3600), per_id_extra=(6, 86400))
    if blocked:
        return blocked

    try:
        send_phone_otp(mobile)
    except RuntimeError as e:
        return {"success": False, "error": str(e)}
    except Exception as e:
        print(f"Phone OTP send error: {e}")
        return {"success": False, "error": "Could not send the verification code. Please try again."}

    return {"success": True}


@app.post("/auth/verify-phone-otp")
def verify_phone_otp_endpoint(req: VerifyPhoneOtpRequest, request: Request):
    from app.services.phone_otp import check_phone_otp
    from app.services.auth import get_or_create_phone_account, normalize_mobile

    mobile = normalize_mobile(req.mobile)
    code = req.code.strip()
    if not mobile or not code:
        return {"success": False, "error": "Mobile number and code are required."}

    blocked = ratelimit.enforce(request, "phone-check", mobile, per_ip=(60, 600), per_id=(8, 600))
    if blocked:
        return blocked

    try:
        approved = check_phone_otp(mobile, code)
    except RuntimeError as e:
        return {"success": False, "error": str(e)}
    except Exception as e:
        print(f"Phone OTP verify error: {e}")
        return {"success": False, "error": "Could not verify the code. Please try again."}

    if not approved:
        return {"success": False, "error": "Incorrect or expired code."}

    try:
        account, is_new = get_or_create_phone_account(mobile, name=req.name)
    except ValueError:
        # New number, no name supplied yet — let the frontend collect one
        # and retry the same call with `name` set, without re-sending the OTP.
        return {"success": False, "needs_name": True, "error": "What should we call you?"}
    except Exception as e:
        print(f"Phone account error: {e}")
        return {"success": False, "error": "Could not sign you in. Please try again."}

    return _account_auth_response(account, is_new)


class ResumeRequest(BaseModel):
    token: str


@app.post("/auth/resume")
def auth_resume(req: ResumeRequest):
    from app.services.session import verify_session_token
    from app.services.auth import get_account_by_id

    from app.services.revocation import is_revoked

    account_id = verify_session_token(req.token)
    if not account_id or is_revoked(req.token):
        return {"success": False, "expired": True}

    try:
        account = get_account_by_id(account_id)
    except Exception as e:
        print(f"Resume lookup error: {e}")
        return {"success": False, "error": "Could not resume your session. Please try again."}

    if not account:
        return {"success": False, "expired": True}

    return _account_auth_response(account)


def _authed_account(token: str):
    """Account for a valid, non-revoked session token, else None."""
    from app.services.session import verify_session_token
    from app.services.revocation import is_revoked
    from app.services.auth import get_account_by_id

    account_id = verify_session_token(token)
    if not account_id or is_revoked(token):
        return None
    return get_account_by_id(account_id)


_SESSION_EXPIRED = {"success": False, "expired": True, "error": "Your session has expired. Please sign in again."}


class LogoutRequest(BaseModel):
    token: str


@app.post("/auth/logout")
def auth_logout(req: LogoutRequest):
    from app.services.revocation import revoke
    # Always succeeds from the client's point of view; the device clears its own copy regardless.
    return {"success": True, "revoked": revoke(req.token)}


class AddMobileSendRequest(BaseModel):
    token: str
    mobile: str


class AddMobileVerifyRequest(BaseModel):
    token: str
    mobile: str
    code: str


@app.post("/auth/profile/mobile/send")
def profile_mobile_send(req: AddMobileSendRequest, request: Request):
    """Google / legacy accounts without a verified phone: text a code to add one."""
    from app.services.auth import normalize_mobile, get_account_by_mobile, set_verified_mobile
    from app.services.phone_otp import send_phone_otp

    account = _authed_account(req.token)
    if not account:
        return _SESSION_EXPIRED
    mobile = normalize_mobile(req.mobile)
    if not mobile:
        return {"success": False, "error": "Please enter a valid mobile number with country code, e.g. +91 98765 43210."}

    other = get_account_by_mobile(mobile)
    if other and other["id"] != account["id"]:
        return {"success": False, "error": "That mobile number is already used by another account."}

    if not settings.REQUIRE_PHONE_VERIFICATION:
        try:
            updated = set_verified_mobile(account["id"], mobile, verified=False)
        except ValueError:
            return {"success": False, "error": "That mobile number is already used by another account."}
        return {**_account_auth_response(updated), "done": True}

    blocked = ratelimit.enforce(request, "phone-send", mobile, per_ip=(20, 3600), per_id=(3, 3600), per_id_extra=(6, 86400))
    if not blocked:
        blocked = ratelimit.enforce(request, "phone-send-acct", account["id"], per_id=(6, 3600))
    if blocked:
        return blocked
    try:
        send_phone_otp(mobile)
    except RuntimeError as e:
        return {"success": False, "error": str(e)}
    except Exception as e:
        print(f"Profile SMS send error: {e}")
        return {"success": False, "error": "Could not send the verification code. Please try again."}
    return {"success": True, "mobile": mobile}


@app.post("/auth/profile/mobile/verify")
def profile_mobile_verify(req: AddMobileVerifyRequest, request: Request):
    from app.services.auth import normalize_mobile, set_verified_mobile
    from app.services.phone_otp import check_phone_otp

    account = _authed_account(req.token)
    if not account:
        return _SESSION_EXPIRED
    mobile = normalize_mobile(req.mobile)
    code = req.code.strip()
    if not mobile or not code:
        return {"success": False, "error": "Mobile number and code are required."}

    blocked = ratelimit.enforce(request, "phone-check", mobile, per_ip=(60, 600), per_id=(8, 600))
    if blocked:
        return blocked
    try:
        approved = check_phone_otp(mobile, code)
    except RuntimeError as e:
        return {"success": False, "error": str(e)}
    except Exception as e:
        print(f"Profile SMS check error: {e}")
        return {"success": False, "error": "Could not verify the code. Please try again."}
    if not approved:
        return {"success": False, "error": "Incorrect or expired code."}

    try:
        updated = set_verified_mobile(account["id"], mobile)
    except ValueError:
        return {"success": False, "error": "That mobile number is already used by another account."}
    except Exception as e:
        print(f"Profile mobile save error: {e}")
        return {"success": False, "error": "Could not save your number. Please try again."}
    return _account_auth_response(updated)


class BillingCreateOrderRequest(BaseModel):
    token: str
    plan_id: str


class BillingVerifyRequest(BaseModel):
    token: str
    plan_id: str
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


@app.post("/billing/create-order")
def billing_create_order(req: BillingCreateOrderRequest):
    from app.services import razorpay_service

    account = _authed_account(req.token)
    if not account:
        return _SESSION_EXPIRED
    if req.plan_id not in razorpay_service.PLANS:
        return {"success": False, "error": "Invalid plan selected."}
    if not razorpay_service.is_configured():
        return {"success": False, "error": "Payments are not configured yet."}

    try:
        order = razorpay_service.create_order(req.plan_id, account)
    except Exception as e:
        print(f"Razorpay create-order error: {e}")
        return {"success": False, "error": "Could not start checkout right now. Please try again."}

    return {
        "success": True,
        "key_id": settings.RAZORPAY_KEY_ID,
        "order_id": order["id"],
        "amount": order["amount"],
        "currency": order.get("currency", "INR"),
        "plan_id": req.plan_id,
        "plan_label": razorpay_service.PLANS[req.plan_id]["label"],
        "prefill": {
            "name": account.get("name") or "",
            "email": account.get("email") or "",
            "contact": account.get("mobile") or "",
        },
    }


@app.post("/billing/verify")
def billing_verify(req: BillingVerifyRequest):
    from app.services import razorpay_service
    from app.services.auth import activate_subscription

    account = _authed_account(req.token)
    if not account:
        return _SESSION_EXPIRED

    if not razorpay_service.verify_payment_signature(
        req.razorpay_order_id, req.razorpay_payment_id, req.razorpay_signature
    ):
        return {"success": False, "error": "Payment verification failed. Please contact support if money was debited."}

    try:
        order = razorpay_service.fetch_order(req.razorpay_order_id)
    except Exception as e:
        print(f"Razorpay fetch-order error: {e}")
        return {"success": False, "error": "Could not confirm your payment with Razorpay. Please try again shortly."}

    notes = order.get("notes") or {}
    if isinstance(notes, list):
        notes = {}
    auth_plan_id = notes.get("plan_id") or req.plan_id
    plan = razorpay_service.PLANS.get(auth_plan_id)
    if (
        notes.get("app") != "vaakify"
        or str(notes.get("account_id")) != str(account["id"])
        or not plan
        or int(order.get("amount", 0)) != plan["amount_paise"]
    ):
        return {"success": False, "error": "Order details do not match this account or plan."}

    updated = activate_subscription(
        account["id"],
        auth_plan_id,
        plan["days"],
        req.razorpay_order_id,
        req.razorpay_payment_id,
    )
    if not updated:
        return {"success": False, "error": "Account not found."}
    return _account_auth_response(updated)


@app.post("/billing/webhook")
async def billing_webhook(request: Request):
    import json
    from app.services import razorpay_service
    from app.services.auth import activate_subscription

    raw_body = await request.body()
    sig = request.headers.get("x-razorpay-signature", "")
    if not razorpay_service.verify_webhook_signature(raw_body, sig):
        raise HTTPException(status_code=400, detail="Invalid Razorpay webhook signature")

    try:
        event_data = json.loads(raw_body.decode("utf-8"))
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid webhook JSON")

    event_name = event_data.get("event", "")
    if event_name not in ("payment.captured", "order.paid"):
        return {"received": True, "ignored": event_name}

    payload = event_data.get("payload") or {}
    payment_entity = (payload.get("payment") or {}).get("entity") or {}
    order_entity = (payload.get("order") or {}).get("entity") or {}
    order_id = order_entity.get("id") or payment_entity.get("order_id") or ""
    payment_id = payment_entity.get("id") or ""
    notes = order_entity.get("notes") or payment_entity.get("notes") or {}
    if isinstance(notes, list):
        notes = {}

    if not notes and order_id and razorpay_service.is_configured():
        try:
            fetched = razorpay_service.fetch_order(order_id)
            notes = fetched.get("notes") or {}
            if not order_entity:
                order_entity = fetched
        except Exception as e:
            print(f"Webhook fetch_order failed for {order_id}: {e}")

    if notes.get("app") != "vaakify":
        return {"received": True, "ignored": "other_app"}

    account_id = notes.get("account_id")
    plan_id = notes.get("plan_id")
    plan = razorpay_service.PLANS.get(plan_id)
    amount = order_entity.get("amount") or payment_entity.get("amount") or 0
    if not account_id or not plan or int(amount) != plan["amount_paise"]:
        return {"received": True, "ignored": "unmatched_order"}

    activate_subscription(account_id, plan_id, plan["days"], order_id, payment_id)
    return {"received": True}


class AddEmailSendRequest(BaseModel):
    token: str
    email: str


class AddEmailVerifyRequest(BaseModel):
    token: str
    email: str
    code: str


@app.post("/auth/profile/email/send")
def profile_email_send(req: AddEmailSendRequest, request: Request):
    """Phone-only accounts: email a code to the address they want to add."""
    from app.services.auth import is_valid_email, get_account_by_email
    from app.services.session import make_email_code
    from app.services.email_otp import send_otp_email

    account = _authed_account(req.token)
    if not account:
        return _SESSION_EXPIRED
    email = req.email.strip().lower()
    if not is_valid_email(email):
        return {"success": False, "error": "Please enter a valid email address."}

    other = get_account_by_email(email)
    if other and other["id"] != account["id"]:
        return {"success": False, "error": "That email is already used by another account."}

    blocked = ratelimit.enforce(request, "email-send", email, per_ip=(20, 3600), per_id=(5, 3600))
    if not blocked:
        blocked = ratelimit.enforce(request, "email-send-acct", account["id"], per_id=(6, 3600))
    if blocked:
        return blocked

    code = make_email_code(account["id"], email)
    if not code:
        return {"success": False, "error": "Adding an email is temporarily unavailable. Please try again shortly."}
    try:
        send_otp_email(email, account["name"], code)
    except Exception as e:
        print(f"Profile email send error: {e}")
        return {"success": False, "error": "Could not send the verification email. Please try again."}
    return {"success": True}


@app.post("/auth/profile/email/verify")
def profile_email_verify(req: AddEmailVerifyRequest, request: Request):
    from app.services.auth import is_valid_email, set_verified_email
    from app.services.session import check_email_code

    account = _authed_account(req.token)
    if not account:
        return _SESSION_EXPIRED
    email = req.email.strip().lower()
    if not is_valid_email(email) or not req.code.strip():
        return {"success": False, "error": "Email and code are required."}

    blocked = ratelimit.enforce(request, "email-check", email, per_ip=(60, 600), per_id=(8, 600))
    if not blocked:
        blocked = ratelimit.enforce(request, "email-check-acct", account["id"], per_id=(8, 600))
    if blocked:
        return blocked
    if not check_email_code(account["id"], email, req.code):
        return {"success": False, "error": "Incorrect or expired code."}

    try:
        updated = set_verified_email(account["id"], email)
    except ValueError:
        return {"success": False, "error": "That email is already used by another account."}
    except Exception as e:
        print(f"Profile email save error: {e}")
        return {"success": False, "error": "Could not save your email. Please try again."}
    return _account_auth_response(updated)


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    email: str
    code: str
    new_password: str


@app.post("/auth/forgot-password")
def auth_forgot_password(req: ForgotPasswordRequest, request: Request):
    from app.services.auth import get_account_by_email
    from app.services.email_otp import issue_otp

    email = req.email.strip().lower()
    if not email:
        return {"success": False, "error": "Please enter your email address."}
    blocked = ratelimit.enforce(request, "email-send", email, per_ip=(20, 3600), per_id=(5, 3600))
    if blocked:
        return blocked
    try:
        account = get_account_by_email(email)
        if account:
            issue_otp(email, account["name"])
    except Exception as e:
        print(f"Forgot password error: {e}")
    # Same response whether or not the account exists
    return {"success": True, "message": "If an account exists for that email, we've sent a 6-digit code."}


@app.post("/auth/reset-password")
def auth_reset_password(req: ResetPasswordRequest, request: Request):
    from app.services.email_otp import verify_otp
    from app.services.auth import set_password_by_email

    email = req.email.strip().lower()
    blocked = ratelimit.enforce(request, "email-check", email, per_ip=(60, 600), per_id=(8, 600))
    if blocked:
        return blocked
    if len(req.new_password) < 6:
        return {"success": False, "error": "Password should be at least 6 characters."}

    ok, error = verify_otp(email, req.code.strip())
    if not ok:
        return {"success": False, "error": error or "Incorrect or expired code."}

    try:
        if not set_password_by_email(email, req.new_password):
            return {"success": False, "error": "Could not reset your password. Please try again."}
    except Exception as e:
        print(f"Reset password error: {e}")
        return {"success": False, "error": "Could not reset your password. Please try again."}
    return {"success": True}


@app.get("/progress/{child_id}/history")
def get_child_progress_history(child_id: str, days: int = 30, limit: int = 200, account: dict = Depends(require_login)):
    from app.services.progress import get_word_history
    require_owner(account, child_id)
    days = max(1, min(days, 365))
    limit = max(1, min(limit, 500))
    try:
        return {"success": True, "attempts": get_word_history(child_id, days, limit)}
    except Exception as e:
        print(f"Progress history fetch error: {e}")
        return {"success": False, "error": "Could not load history right now."}


FALLBACK_REPLIES = {
    "english": "Hmm, I'm not sure about that one! Try asking me about the app, your character friends, or how to practice a word.",
    "hindi": "मुझे इसके बारे में पता नहीं है! ऐप या दोस्तों के बारे में पूछें।",
    "kannada": "ಅದರ ಬಗ್ಗೆ ನನಗೆ ಗೊತ್ತಿಲ್ಲ! ಆ್ಯಪ್ ಅಥವಾ ಸ್ನೇಹಿತರ ಬಗ್ಗೆ ಕೇಳಿ.",
}

@app.post("/chat")
def chat(request: Request, req: ChatRequest):
    if (blocked := _limited(request, "chat", 120)):
        return blocked
    cached = find_cached_answer(req.message)
    if cached:
        return {"reply": cached, "matched": True}

    fallback = FALLBACK_REPLIES.get(req.language, FALLBACK_REPLIES["english"])
    return {"reply": fallback, "matched": False}


@app.get("/phoneme-card/{phoneme}")
def phoneme_card(request: Request, phoneme: str, language: str = "english"):
    """Get the phoneme card with SVG mouth diagram and tip."""
    if (blocked := _limited(request, "phoneme-card", 600)):
        return blocked
    card = get_phoneme_card(phoneme.upper())
    if not card:
        return {"error": f"Phoneme {phoneme} not found"}
    if language != "english":
        card = dict(card)
        if card.get("tip"):
            card["tip"] = translate_to_language(card["tip"], language)
        if card.get("tongue"):
            card["tongue"] = translate_to_language(card["tongue"], language)
        if card.get("name"):
            card["name"] = translate_to_language(card["name"], language)
    return card


@app.post("/playback-compare")
def playback_compare(
    request: Request,
    child_audio: UploadFile = File(...),
    target_word: str = Form(..., max_length=200),
    character: str = Form(default="BOLT"),
    language: str = Form(default="english"),
):
    """
    Returns both the child recording and character audio
    so the child can compare them side by side.
    """
    if (blocked := _limited(request, "playback", 120)):
        return blocked
    check_upload_size(child_audio)
    child_bytes = child_audio.file.read()
    character_text = f"{target_word}"
    character_audio = speak(character_text, character, "instruction")

    return {
        "child_audio": __import__("base64").b64encode(child_bytes).decode(),
        "character_audio": __import__("base64").b64encode(character_audio).decode(),
        "target_word": target_word,
    }
# force rebuild
# cache bust Sun Jul 19 16:46:41 IST 2026
