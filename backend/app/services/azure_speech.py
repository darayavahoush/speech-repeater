"""Azure pronunciation assessment (REST, short audio: keep recordings under 30s)."""
import base64
import json
import os
import subprocess
import tempfile

import requests

LOCALES = {"hindi": "hi-IN", "kannada": "kn-IN", "english": os.getenv("AZURE_ENGLISH_LOCALE", "en-IN")}
WEAK_BELOW = 60


def configured() -> bool:
    return bool(os.getenv("AZURE_SPEECH_KEY") and os.getenv("AZURE_SPEECH_REGION"))


def to_wav(audio_bytes: bytes) -> bytes:
    # No volume boost or band-pass here: Azure scores better on unfiltered audio.
    with tempfile.TemporaryDirectory() as d:
        src, dst = f"{d}/in", f"{d}/out.wav"
        with open(src, "wb") as f:
            f.write(audio_bytes)
        subprocess.run(["ffmpeg", "-y", "-i", src, "-t", "30", "-ar", "16000", "-ac", "1", dst],
                       capture_output=True, check=True)
        with open(dst, "rb") as f:
            return f.read()


def assess(wav: bytes, reference: str, locale: str):
    """The best result dict, or None when Azure heard no speech."""
    params = {"ReferenceText": reference, "GradingSystem": "HundredMark", "Granularity": "Phoneme",
              "Dimension": "Comprehensive", "EnableMiscue": True}
    res = requests.post(
        f"https://{os.environ['AZURE_SPEECH_REGION']}.stt.speech.microsoft.com"
        "/speech/recognition/conversation/cognitiveservices/v1",
        params={"language": locale, "format": "detailed"},
        headers={
            "Ocp-Apim-Subscription-Key": os.environ["AZURE_SPEECH_KEY"],
            "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000",
            "Pronunciation-Assessment": base64.b64encode(json.dumps(params).encode()).decode(),
        },
        data=wav, timeout=40,
    )
    res.raise_for_status()
    body = res.json()
    if body.get("RecognitionStatus") != "Success" or not body.get("NBest"):
        return None
    return body["NBest"][0]


def score_of(item: dict, key: str = "AccuracyScore"):
    # REST puts scores on the item; the SDK shape nests them. Accept both.
    return item.get(key, item.get("PronunciationAssessment", {}).get(key, 0))


def sentence_result(best: dict) -> dict:
    words = []
    for w in best.get("Words", []):
        error = w.get("ErrorType") or w.get("PronunciationAssessment", {}).get("ErrorType", "None")
        score = score_of(w)
        if error == "Omission":
            status = "missed"
        elif error == "Insertion":
            status = "extra"
        else:
            status = "good" if score >= WEAK_BELOW else "practise"
        words.append({"word": w.get("Word", ""), "score": round(score), "status": status})
    return {"sentence_words": words,
            "composite_score": round(score_of(best, "PronScore")),
            "fluency": round(score_of(best, "FluencyScore")),
            "completeness": round(score_of(best, "CompletenessScore"))}


def english_phoneme_scores(wav: bytes, word: str):
    """[(ARPAbet, score)] for one English word. Azure only names phonemes for en-US."""
    best = assess(wav, word, "en-US")
    if not best:
        return None
    return [(p.get("Phoneme", "").upper(), score_of(p))
            for w in best.get("Words", []) for p in w.get("Phonemes", [])]
