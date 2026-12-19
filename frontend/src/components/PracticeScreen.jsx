import { useState, useEffect, useRef } from "react";
import { CHARACTERS } from "../assets/characters";
import WaitingStage from "./WaitingStage";
import ZoomImage from "./ZoomImage";
import DrawingOverlay from "./DrawingOverlay";
import { startJob, sendToBackground, finishJob, getJobs, useDrawJobs } from "../utils/drawJobs";
import CharacterBackdrop from "./CharacterBackdrop";
import CharacterDock from "./CharacterDock";
import { useAudio } from "../hooks/useAudio";
import MicNotice from "./MicNotice";
import { evaluateAttempt, evaluateSentence } from "../utils/api";
import { friendlyPhoneme, phonemeExample } from "../utils/phonemeMap";
import { displayPhoneme } from "../utils/phonemeMapIndic";
import { t, uiLang } from "../utils/i18n";
import { getTheme, getSurface } from "../utils/themes";
import { API_BASE } from "../utils/config";
import { sentencePictures } from "../utils/sentencePictures";
import { curatedFor } from "../utils/sentenceBank";
import { pictureFor } from "../utils/sentencePictures";
import { tokenBounds, activeToken } from "../utils/wordTiming";
import "../practice.css";

// i18n labels carry a leading emoji; the screen uses icons instead
const plain = (str) => String(str).replace(/^[^\p{L}\p{N}]+/u, "");
const SpeakerIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a9 9 0 0 1 0 12"/></svg>
);
const MicIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3" fill="currentColor"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3M8 22h8"/></svg>
);

const BASE = API_BASE;

const NO_SPEECH_MESSAGES = {
  english: "I couldn't hear anything that time. Tap Try again and say the word a little louder!",
  hindi: "इस बार मुझे कुछ सुनाई नहीं दिया। \"फिर कोशिश करें\" दबाओ और शब्द थोड़ा ज़ोर से बोलो!",
  kannada: "ಈ ಬಾರಿ ನನಗೆ ಏನೂ ಕೇಳಿಸಲಿಲ್ಲ. \"ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ\" ಒತ್ತಿ ಪದವನ್ನು ಸ್ವಲ್ಪ ಜೋರಾಗಿ ಹೇಳಿ!",
};

export default function PracticeScreen({ character, language = "english", wordData, sessionId, attemptNumber, attemptHistory = [], onResult, onSwitchCharacter, darkMode, childId, onRedraw }) {
  const [phase, setPhase] = useState("listen");
  const [waitStage, setWaitStage] = useState(0);
  const [submitError, setSubmitError] = useState(false);
  const [noSpeech, setNoSpeech] = useState(false);
  useEffect(() => {
    setWaitStage(0);
    if (phase !== "loading") return;
    const t1 = setTimeout(() => setWaitStage(1), 6000);
    const t2 = setTimeout(() => setWaitStage(2), 15000);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [phase]);
  const [playingChar, setPlayingChar] = useState(false);
  const [playingChild, setPlayingChild] = useState(false);
  const [speed, setSpeed] = useState(1.0);
  const [playingPhoneme, setPlayingPhoneme] = useState(null);
  const { isRecording, audioBlob, audioUrl, micError, startRecording, stopRecording, reset } = useAudio();
  const char = CHARACTERS[character];
  const th = getTheme(character, darkMode);
  const [imageIndex, setImageIndex] = useState(0);
  const [selectedPhoneme, setSelectedPhoneme] = useState(null);
  const [phonemeCard, setPhonemeCard] = useState(null);
  const [cardLoading, setCardLoading] = useState(false);
  const [playingInstructions, setPlayingInstructions] = useState(false);

  useEffect(() => { document.body.style.background = th.bg; document.body.style.transition = "background 0.5s ease"; }, [th.bg]);

  const [activeTok, setActiveTok] = useState(-1);   // which word of a sentence is being spoken
  const [tappedPic, setTappedPic] = useState(null);   // the picture whose own word is being spoken
  // Speaks the word or sentence, or `text` when a single picture was tapped. For a whole sentence the words
  // light up one by one while it plays.
  const playWord = async (speed = 1.0, text = wordData.word) => {
    setPlayingChar(true);
    const whole = text === wordData.word && wordData.is_sentence;
    let raf = 0;
    const stop = () => { cancelAnimationFrame(raf); setActiveTok(-1); setTappedPic(null); setPlayingChar(false); };
    try {
      const form = new FormData();
      form.append("word", text);
      form.append("speed", String(speed));
      form.append("language", language);
      form.append("character", character);
      const res = await fetch(`${API_BASE}/speak/word`, { method: "POST", body: form });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = stop;
      audio.onerror = stop;
      await audio.play();
      if (whole && Number.isFinite(audio.duration) && audio.duration > 0) {
        const bounds = tokenBounds(sentenceTokens, audio.duration);
        const tick = () => { setActiveTok(activeToken(bounds, audio.currentTime)); raf = requestAnimationFrame(tick); };
        tick();
      }
    } catch { stop(); }
  };

  const playPhoneme = async (p) => {
    setPlayingPhoneme(p);
    try {
      const params = new URLSearchParams({ character, speed: String(speed), language });
      const res = await fetch(`${BASE}/speak/phoneme/${p}?${params}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.play();
      audio.onended = () => setPlayingPhoneme(null);
    } catch { setPlayingPhoneme(null); }
  };

  const fetchPhonemeCard = async (p, lang) => {
    setCardLoading(true);
    try {
      const params = new URLSearchParams({ language: uiLang(lang) });
      const res = await fetch(`${BASE}/phoneme-card/${p}?${params}`);
      const data = await res.json();
      setPhonemeCard(data.error ? null : data);
    } catch {
      setPhonemeCard(null);
    } finally {
      setCardLoading(false);
    }
  };

  const handlePhonemeClick = (p) => {
    playPhoneme(p);
    setSelectedPhoneme(p);
    fetchPhonemeCard(p, language);
  };

  // Re-fetch instructions in the new language if a phoneme card is already open
  useEffect(() => {
    if (selectedPhoneme) fetchPhonemeCard(selectedPhoneme, language);
  }, [language, uiLang(language)]);

  const playInstructions = async () => {
    if (!phonemeCard?.tip) return;
    setPlayingInstructions(true);
    try {
      const form = new FormData();
      form.append("text", phonemeCard.tip);
      form.append("character", character);
      form.append("speed", "0.95");
      form.append("language", language);
      const res = await fetch(`${BASE}/speak`, { method: "POST", body: form });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.play();
      audio.onended = () => setPlayingInstructions(false);
    } catch { setPlayingInstructions(false); }
  };

  const playChildAudio = () => {
    if (!audioUrl) return;
    setPlayingChild(true);
    const audio = new Audio(audioUrl);
    audio.play();
    audio.onended = () => setPlayingChild(false);
  };

  const handleRecord = async () => {
    setPhase("record");
    // If the mic can't start (blocked, busy, none), go back to the button so the child isn't left on a blank panel.
    if (!(await startRecording())) setPhase("listen");
  };

  const handleSubmit = async () => {
    if (!audioBlob) return;
    setPhase("loading");
    setSubmitError(false);
    setNoSpeech(false);
    try {
      const result = await (wordData.is_sentence ? evaluateSentence : evaluateAttempt)({
        audio: audioBlob,
        targetWord: wordData.word,
        character,
        language: wordData.language || "english",
        condition: "autism",
        attemptNumber,
        sessionId,
        childId,
        attemptHistory,
      });
      if (result.no_speech) {
        // Nothing but silence/noise was recorded: don't count it as an attempt, just ask for another go.
        setNoSpeech(true);
        setPhase("record");
        return;
      }
      const newHistory = [...attemptHistory, result];
      onResult({ ...result, attemptNumber, attemptHistory: newHistory, childAudioUrl: audioUrl });
    } catch (err) {
      console.error(err);
      setSubmitError(true);
      setPhase("record");
    }
  };

  const [redrawing, setRedrawing] = useState(false);
  const [redrawOpen, setRedrawOpen] = useState(false);
  const [redrawHint, setRedrawHint] = useState("");
  const [redrawCount, setRedrawCount] = useState(0);
  const [redrawJobId, setRedrawJobId] = useState(null);
  const REDRAW_MAX = 3; // each redraw is a paid image call, so only a few per word
  const REDRAW = {
    english: ["Wrong picture?", "What should it show? (optional)", "Draw it", "Drawing…", "Cancel", "e.g. a girl closing her eyes"],
    hindi: ["गलत तस्वीर?", "इसमें क्या दिखना चाहिए? (वैकल्पिक)", "बनाओ", "बना रहे हैं…", "रद्द करें", "जैसे: आँखें बंद करती लड़की"],
    kannada: ["ತಪ್ಪು ಚಿತ್ರ?", "ಇದರಲ್ಲಿ ಏನು ತೋರಿಸಬೇಕು? (ಐಚ್ಛಿಕ)", "ಬಿಡಿಸಿ", "ಬಿಡಿಸುತ್ತಿದ್ದೇವೆ…", "ರದ್ದು", "ಉದಾ: ಕಣ್ಣು ಮುಚ್ಚುತ್ತಿರುವ ಹುಡುಗಿ"],
  }[language] || ["Wrong picture?", "What should it show? (optional)", "Draw it", "Drawing…", "Cancel", "e.g. a girl closing her eyes"];
  const redrawJob = useDrawJobs().find((j) => j.id === redrawJobId);
  const doRedraw = async () => {
    setRedrawing(true);
    const hint = redrawHint.trim();
    const { id, promise } = startJob({ kind: "redraw", label: wordData?.word || "", run: () => onRedraw(hint) });
    setRedrawJobId(id);
    let ok = false;
    try { ok = !!(await promise); } catch (e) { console.error(e); }
    setRedrawing(false);
    if (ok) { setRedrawCount((n) => n + 1); setRedrawOpen(false); setRedrawHint(""); }
    if (getJobs().find((j) => j.id === id)?.background) return; // announced by a toast instead
    if (ok) { finishJob(id); setRedrawJobId(null); } // on failure the card stays and says so
  };
  const redrawToBackground = () => { sendToBackground(redrawJobId); setRedrawJobId(null); setRedrawOpen(false); };
  const redrawClose = () => { finishJob(redrawJobId); setRedrawJobId(null); };
  const sentencePics = wordData?.is_sentence
    ? (curatedFor(wordData.word)?.pics || sentencePictures(wordData.english_word || wordData.word))
    : [];
  const sentenceTokens = wordData?.is_sentence ? wordData.word.split(/\s+/).filter(Boolean) : [];
  // Each sentence picture with the sentence word it stands for and where that word sits in the sentence.
  const lk = language === "hindi" ? "hi" : language === "kannada" ? "kn" : "en";
  const bankEntry = wordData?.is_sentence ? curatedFor(wordData.word) : null;
  const picInfo = sentencePics.map((p) => {
    if (lk === "en") {
      const idx = sentenceTokens.findIndex((tk) => pictureFor(tk.toLowerCase().replace(/[^a-z']/g, "")) === p.id);
      return { ...p, idx, label: idx >= 0 ? sentenceTokens[idx].replace(/[^a-z']/gi, "") : p.word };
    }
    const m = bankEntry?.tok?.[lk]?.[p.word];
    return { ...p, idx: m ? m[1] : -1, label: m ? m[0] : "" };
  });
  const speakPic = (p) => { if (playingChar || !p.label) return; setTappedPic(p.id); playWord(1.0, p.label); };
  const TAP_HINT = { english: "Tap a picture to hear it", hindi: "सुनने के लिए तस्वीर दबाओ", kannada: "ಕೇಳಲು ಚಿತ್ರ ಒತ್ತಿ" }[language] || "Tap a picture to hear it";
  const imageUrl = wordData?.image_base64 ? `data:image/png;base64,${wordData.image_base64}` : null;

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "12px 14px", position: "relative" }}>
      {redrawJob && (
        <DrawingOverlay language={language} buddyName={char.name} accent={th.accent} kind="redraw" startedAt={redrawJob.startedAt}
          failed={redrawJob.status === "error"} onBackground={redrawToBackground} onClose={redrawClose} />
      )}
      <CharacterBackdrop character={character || "BOLT"} />
      <div style={{ width: "100%", maxWidth: "980px", display: "flex", flexDirection: "column", alignItems: "center", gap: "16px", position: "relative", zIndex: 1 }}>
      <h1 className="sr-only">{wordData?.word}</h1>
      <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "16px" }}>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", gap: "12px" }}>
          <CharacterDock character={character} language={language} darkMode={darkMode} size={64} onSelect={onSwitchCharacter} />
          <div className="attempt-pill" style={{ background: th.card, borderColor: `${th.accent}55`, color: th.sub }}>
            <span key={attemptNumber} className="attempt-n fx-bump" style={{ background: th.accent }}>{attemptNumber}</span>
            {t(language, "attempt")}
          </div>
        </div>
        </div>

        <div className={`practice-grid practice-even${phase === "loading" ? " is-loading" : ""}`}>
        <div className="practice-col">
        <div className="fx-spot fx-lift fx-in" style={{ width: "100%", boxSizing: "border-box", background: `linear-gradient(165deg, ${th.accent}40 0%, ${th.card} 50%, ${th.bg} 100%)`, border: `1.5px solid ${th.accent}77`, borderRadius: "24px", padding: "16px", display: "flex", flexDirection: "column", alignItems: "center", gap: "12px", boxShadow: `0 10px 32px ${th.accent}26` }}>
          {(() => {
            const imgs = wordData?.images?.length > 0 ? wordData.images : imageUrl ? [{ label: wordData?.word, image_base64: wordData?.image_base64 }] : [];
            const idx = Math.min(imageIndex, Math.max(imgs.length - 1, 0));
            const current = imgs[idx];
            return (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", width: "100%" }}>
                <div className="fx-tilt" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "12px", minHeight: "clamp(190px, 38dvh, 460px)", width: "100%", boxSizing: "border-box", background: "rgba(255,250,240,0.95)", borderRadius: "22px", padding: "12px" }}>
                  {current?.pair ? (
                    <>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}>
                        <ZoomImage language={language} src={"data:image/png;base64," + current.image_base64} alt={current.label_1} style={{ width: "clamp(110px, 21dvh, 250px)", height: "clamp(110px, 21dvh, 250px)", maxWidth: "100%", objectFit: "contain", borderRadius: "12px" }} />
                        <span style={{ color: th.sub, fontSize: "0.84rem", fontWeight: 600, textTransform: "capitalize", fontFamily: "Nunito, sans-serif" }}>{language === "english" ? current.label_1 : ""}</span>
                      </div>
                      <span style={{ color: th.ink, fontSize: "1.4rem", fontWeight: 800 }}>+</span>
                      {current.image_base64_2 && (
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}>
                          <ZoomImage language={language} src={"data:image/png;base64," + current.image_base64_2} alt={current.label_2} style={{ width: "clamp(110px, 21dvh, 250px)", height: "clamp(110px, 21dvh, 250px)", maxWidth: "100%", objectFit: "contain", borderRadius: "12px" }} />
                          <span style={{ color: th.sub, fontSize: "0.84rem", fontWeight: 600, textTransform: "capitalize", fontFamily: "Nunito, sans-serif" }}>{language === "english" ? current.label_2 : ""}</span>
                        </div>
                      )}
                    </>
                  ) : current ? (
                    <ZoomImage language={language} src={"data:image/png;base64," + current.image_base64} alt={current.label} style={{ width: "clamp(150px, 33dvh, 400px)", height: "clamp(150px, 33dvh, 400px)", maxWidth: "100%", objectFit: "contain", borderRadius: "16px" }} />
                  ) : sentencePics.length > 0 ? (
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
                      <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center", alignItems: "flex-end" }}>
                        {picInfo.map((p) => (
                          <div key={p.id} className={`sp-tile${(activeTok >= 0 && p.idx === activeTok) || tappedPic === p.id ? " on" : ""}`} style={{ "--ta": th.accent }}>
                            <ZoomImage language={language} src={`/pictograms/${p.id}.png`} alt={p.label || p.word} onTap={p.label ? () => speakPic(p) : undefined} className={`sp-img sp-n${Math.min(sentencePics.length, 4)}`} />
                            {p.label && <span className="sp-label">{p.label}</span>}
                          </div>
                        ))}
                      </div>
                      {picInfo.some((p) => p.label) && <span style={{ color: "#6b5b8a", fontFamily: "Nunito, sans-serif", fontWeight: 700, fontSize: "0.82rem" }}>{TAP_HINT}</span>}
                    </div>
                  ) : (
                    <img src={char.image} alt="" style={{ width: "clamp(110px, 20dvh, 190px)", height: "clamp(110px, 20dvh, 190px)", objectFit: "contain", animation: "float 2.4s ease-in-out infinite" }} />
                  )}
                </div>
                
                {current && !current.pair && !["color_swatch", "color_pair"].includes(current.match_type) && onRedraw && redrawCount < REDRAW_MAX && (
                  redrawOpen ? (
                    <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "8px", fontFamily: "Nunito, sans-serif" }}>
                      <label style={{ color: th.sub, fontSize: "0.82rem", fontWeight: 700 }}>
                        {REDRAW[1]}
                        <input value={redrawHint} onChange={(e) => setRedrawHint(e.target.value)} maxLength={200} placeholder={REDRAW[5]} disabled={redrawing}
                          onKeyDown={(e) => e.key === "Enter" && !redrawing && doRedraw()}
                          style={{ width: "100%", boxSizing: "border-box", marginTop: "4px", background: "rgba(255,255,255,0.9)", border: `1.5px solid ${th.accent}55`, borderRadius: "12px", padding: "10px 12px", fontSize: "0.95rem", fontFamily: "Nunito, sans-serif", fontWeight: 600, outline: "none" }} />
                      </label>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button type="button" disabled={redrawing} onClick={doRedraw} style={{ flex: 1, background: th.accent, color: "#fff", border: "none", borderRadius: "999px", padding: "9px 14px", fontWeight: 800, fontSize: "0.85rem", cursor: redrawing ? "wait" : "pointer", fontFamily: "Nunito, sans-serif" }}>{redrawing ? REDRAW[3] : REDRAW[2]}</button>
                        <button type="button" disabled={redrawing} onClick={() => setRedrawOpen(false)} style={{ background: "transparent", color: th.ink, border: `1.5px solid ${th.accent}55`, borderRadius: "999px", padding: "9px 14px", fontWeight: 700, fontSize: "0.85rem", cursor: "pointer", fontFamily: "Nunito, sans-serif" }}>{REDRAW[4]}</button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setRedrawOpen(true)} style={{ background: "transparent", border: `1.5px solid ${th.accent}55`, color: th.ink, borderRadius: "999px", padding: "6px 14px", fontFamily: "Nunito, sans-serif", fontWeight: 700, fontSize: "0.8rem", cursor: "pointer" }}>{REDRAW[0]}</button>
                  )
                )}
                {imgs.length > 1 && (
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <button onClick={() => setImageIndex(i => Math.max(0, i - 1))} disabled={idx === 0} style={{ width: "30px", height: "30px", borderRadius: "50%", border: `1.5px solid ${th.accent}44`, background: idx === 0 ? "transparent" : th.card, color: th.ink, cursor: idx === 0 ? "not-allowed" : "pointer", opacity: idx === 0 ? 0.3 : 1, fontSize: "1rem", display: "flex", alignItems: "center", justifyContent: "center" }}>←</button>
                    <div style={{ display: "flex", gap: "5px" }}>
                      {imgs.map((_, i) => (
                        <div key={i} onClick={() => setImageIndex(i)} style={{ width: i === idx ? "16px" : "7px", height: "7px", borderRadius: "4px", background: i === idx ? th.accent : `${th.accent}33`, transition: "all 0.2s", cursor: "pointer" }} />
                      ))}
                    </div>
                    <button onClick={() => setImageIndex(i => Math.min(imgs.length - 1, i + 1))} disabled={idx === imgs.length - 1} style={{ width: "30px", height: "30px", borderRadius: "50%", border: `1.5px solid ${th.accent}44`, background: idx === imgs.length - 1 ? "transparent" : th.card, color: th.ink, cursor: idx === imgs.length - 1 ? "not-allowed" : "pointer", opacity: idx === imgs.length - 1 ? 0.3 : 1, fontSize: "1rem", display: "flex", alignItems: "center", justifyContent: "center" }}>→</button>
                  </div>
                )}
              </div>
            );
          })()}

          <div style={{ textAlign: "center" }}>
            <p className="fx-pop clickable" role="button" tabIndex={0} title={t(language, "playing")} onClick={() => { if (!playingChar) { setSpeed(1.0); playWord(1.0); } }} onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !playingChar) { e.preventDefault(); setSpeed(1.0); playWord(1.0); } }} style={{ display: "inline-block", fontFamily: "Nunito, sans-serif", fontSize: "clamp(2.2rem, 5.4dvh, 3.2rem)", fontWeight: 800, color: th.text, margin: 0, letterSpacing: "0.01em", maxWidth: "100%", "--accent": th.accent }}>{wordData?.is_sentence ? sentenceTokens.map((tk, i) => <span key={i} className={`tok${i === activeTok ? " on" : ""}`}>{tk}{i < sentenceTokens.length - 1 ? " " : ""}</span>) : wordData?.word}</p>
          </div>

          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", justifyContent: "center" }}>
            {(wordData?.phonemes || []).map((p, i) => (
              <div
                key={i}
                className="fx-pop fx-in clickable"
                title={language === "english" ? `Tap to hear /${p}/${phonemeExample(p) ? ` — ${phonemeExample(p)}` : ""}` : t(language, "tapSound")}
                onClick={() => handlePhonemeClick(p)}
                style={{
                  "--d": i + 2,
                  display: "flex", flexDirection: "column", alignItems: "center", gap: "2px",
                  background: (playingPhoneme === p || selectedPhoneme === p) ? `${th.accent}22` : th.card,
                  border: `1.5px solid ${(playingPhoneme === p || selectedPhoneme === p) ? th.accent : `${th.accent}55`}`,
                  borderRadius: "10px", padding: "6px 10px", cursor: "pointer",
                  transition: "all 0.15s", transform: playingPhoneme === p ? "scale(1.08)" : "scale(1)",
                }}>
                <span style={{ color: th.ink, fontFamily: "Nunito, sans-serif", fontSize: "1.3rem", fontWeight: 800, lineHeight: 1.2 }}>
                  {language === "english" ? friendlyPhoneme(p) : (displayPhoneme(p, language)?.label || p)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {selectedPhoneme && (
          <div style={{ width: "100%", boxSizing: "border-box", background: getSurface(darkMode, 0.7), border: `1.5px solid ${th.accent}33`, borderRadius: "16px", padding: "14px 16px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "10px" }}>
            {cardLoading && <p style={{ color: th.sub, fontSize: "0.8rem", margin: 0, textAlign: "center" }}>{t(language, "loading")}</p>}
            {!cardLoading && phonemeCard && (
              <>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", width: "100%" }}>
                  {phonemeCard.mouth_svg && (
                    <div className="mouth-svg" dangerouslySetInnerHTML={{ __html: phonemeCard.mouth_svg }} />
                  )}
                  <p style={{ color: th.sub, fontSize: "1rem", margin: 0, lineHeight: 1.5, textAlign: "center", borderLeft: "none", paddingLeft: 0, width: "100%" }}>
                    {phonemeCard.tip}
                  </p>
                </div>
                <p style={{ color: th.text, fontWeight: 800, fontSize: "1.25rem", margin: 0, fontFamily: "Nunito, sans-serif", textAlign: "center" }}>{phonemeCard.name}</p>
                <button onClick={playInstructions} disabled={playingInstructions} style={{ background: `${th.accent}22`, border: `1.5px solid ${th.accent}44`, borderRadius: "12px", padding: "12px 20px", color: th.ink, fontSize: "0.95rem", fontWeight: 700, cursor: "pointer", fontFamily: "Nunito, sans-serif" }}>
                  {t(language, playingInstructions ? "playing" : "hearInstructions")}
                </button>
              </>
            )}
            {!cardLoading && !phonemeCard && (
              <p style={{ color: th.sub, fontSize: "0.8rem", margin: 0, textAlign: "center" }}>{t(language, "noInstructions")}</p>
            )}
          </div>
        )}
        </div>

        <div className="practice-panel fx-spot fx-in" style={{ background: `linear-gradient(165deg, ${th.card}AA 0%, ${th.bg} 100%)`, border: `1.5px solid ${th.accent}55` }}>
        {phase !== "loading" && (
          <div className={`buddy-stage${playingChar ? " talking" : ""}`} style={{ "--wa": th.accent }}>
            <img className="buddy-img clickable" src={char.image} alt="" onClick={() => { if (!playingChar) { setSpeed(1.0); playWord(1.0); } }} />
            <div className="buddy-side">
              <p className="buddy-bubble" style={{ margin: 0, background: th.card, borderColor: `${th.accent}66`, color: th.text }}>
                {phase === "record" && isRecording ? t(language, "buddyRecording") : t(language, "buddyListen", char.name)}
              </p>
              <div className="wait-eq" aria-hidden="true">
                {Array.from({ length: 9 }, (_, k) => <i key={k} style={{ "--k": k }} />)}
              </div>
            </div>
          </div>
        )}
        <div className="practice-controls" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <div className="speed-row">
            <button onClick={() => { setSpeed(0.5); playWord(0.5); }} disabled={playingChar} className="speed-chip fx-pop" style={{ background: th.card, borderColor: `${th.accent}55`, color: th.text }}>
              <SpeakerIcon /> {plain(t(language, "slowestBtn"))}
            </button>
            <button id="hint-hear-voice" onClick={() => { setSpeed(1.0); playWord(1.0); }} disabled={playingChar} className="speed-chip fx-pop" style={{ background: th.card, borderColor: `${th.accent}55`, color: th.text }}>
              <SpeakerIcon /> {plain(t(language, "normalBtn"))}
            </button>
          </div>
          <input type="range" min="0.5" max="1.5" step="0.05" value={speed} aria-label={plain(t(language, "slowLabel"))}
            onChange={(e) => setSpeed(parseFloat(e.target.value))}
            onMouseUp={() => playWord(speed)} onTouchEnd={() => playWord(speed)}
            style={{ width: "100%", accentColor: th.accent }} />
        </div>
        {playingChar && <p style={{ color: th.sub, fontSize: "0.84rem", textAlign: "center", margin: 0 }}>{t(language, "playing")}</p>}

        {(phase === "listen" || (phase === "record" && !isRecording && !audioBlob)) && (
          <MicNotice error={micError} language={language} color={th.text} border={th.accent} />
        )}
        {phase === "listen" && (
          <button onClick={handleRecord} className="mic-cta fx-pop fx-cta" style={{ "--acc": th.accent, background: th.accent, border: "none", borderRadius: "18px", padding: "22px", fontFamily: "Nunito, sans-serif", fontSize: "1.15rem", fontWeight: 800, color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "10px", boxShadow: `0 4px 20px ${th.accent}44` }}>
            <MicIcon />
            {t(language, "nowYouTry")}
          </button>
        )}

        {phase === "record" && isRecording && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "16px" }}>
            <div style={{ position: "relative", width: "88px", height: "88px" }}>
              <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "#FF6B6B", opacity: 0.25, animation: "ping 1.2s ease-in-out infinite" }} />
              <button onClick={stopRecording} style={{ position: "relative", width: "88px", height: "88px", borderRadius: "50%", background: "#FF6B6B", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 20px #FF6B6B44" }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="white">
                  <path d="M12 1a4 4 0 0 1 4 4v7a4 4 0 0 1-8 0V5a4 4 0 0 1 4-4z"/>
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2" fill="none" stroke="white" strokeWidth="2"/>
                  <line x1="12" y1="19" x2="12" y2="23" stroke="white" strokeWidth="2"/>
                  <line x1="8" y1="23" x2="16" y2="23" stroke="white" strokeWidth="2"/>
                </svg>
              </button>
            </div>
            <p style={{ color: th.sub, fontSize: "0.85rem", fontWeight: 600 }}>{t(language, "recordingStop")}</p>
          </div>
        )}

        {phase === "record" && !isRecording && audioBlob && (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ background: getSurface(darkMode, 0.7), border: `1.5px solid ${th.accent}33`, borderRadius: "16px", padding: "14px", display: "flex", gap: "10px" }}>
              <button onClick={playChildAudio} disabled={playingChild} style={{ flex: 1, background: "transparent", border: `1.5px solid ${th.accent}44`, borderRadius: "10px", padding: "10px", color: th.sub, fontSize: "0.8rem", cursor: "pointer", fontWeight: 600, fontFamily: "Nunito, sans-serif" }}>
                {playingChild ? t(language, "playing") : t(language, "hearYourself")}
              </button>
              <button onClick={() => playWord(1.0)} disabled={playingChar} style={{ flex: 1, background: "transparent", border: `1.5px solid ${th.accent}66`, borderRadius: "10px", padding: "10px", color: th.ink, fontSize: "0.8rem", cursor: "pointer", fontWeight: 600, fontFamily: "Nunito, sans-serif" }}>
                {playingChar ? t(language, "playing") : t(language, "hearName", char.name)}
              </button>
            </div>
            {submitError && (
              <p role="status" style={{ color: th.sub, fontSize: "0.85rem", fontWeight: 600, textAlign: "center", margin: 0 }}>
                {t(language, "submitError")}
              </p>
            )}
            {noSpeech && (
              <p role="status" style={{ color: th.sub, fontSize: "0.85rem", fontWeight: 600, textAlign: "center", margin: 0 }}>
                {NO_SPEECH_MESSAGES[uiLang(language)] || NO_SPEECH_MESSAGES.english}
              </p>
            )}
            <button onClick={handleSubmit} style={{ background: th.accent, border: "none", borderRadius: "16px", padding: "20px", fontFamily: "Nunito, sans-serif", fontSize: "1.1rem", fontWeight: 800, color: "#fff", cursor: "pointer", boxShadow: `0 4px 20px ${th.accent}44` }}>
              {t(language, "checkAnswer")}
            </button>
            <button id="hint-mic-button" onClick={() => { reset(); setSubmitError(false); setNoSpeech(false); setPhase("record"); startRecording().then((ok) => { if (!ok) setPhase("listen"); }); }} style={{ background: "transparent", border: `1.5px solid ${th.accent}44`, borderRadius: "12px", padding: "12px", color: th.sub, fontSize: "0.85rem", cursor: "pointer", fontFamily: "Nunito, sans-serif", fontWeight: 600 }}>
              {t(language, "tryAgain")}
            </button>
          </div>
        )}

        {phase === "loading" && (
          <WaitingStage
            character={char}
            language={language}
            color={th.text}
            subColor={th.sub}
            accent={th.accent}
            cardBg={th.card}
            tiles={(wordData?.phonemes || []).map((p) => (language === "english" ? friendlyPhoneme(p) : (displayPhoneme(p, language)?.label || p)))}
            status={waitStage === 0 ? t(language, "listening", char.name) : t(language, waitStage === 1 ? "waitLonger" : "waitLongest")}
          />
        )}
        </div>
        </div>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes ping { 75%, 100% { transform: scale(2.2); opacity: 0; } }
        @keyframes bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-18px); } }
      `}</style>
    </div>
  );
}
