import { useState, useEffect, useRef } from "react";
import { CHARACTERS } from "../assets/characters";
import CharacterBackdrop from "./CharacterBackdrop";
import { useAudio } from "../hooks/useAudio";
import MicNotice from "./MicNotice";
import { inputWord, translateWord, pictureWillDraw } from "../utils/api";
import { t } from "../utils/i18n";
import WordPicker from "./WordPicker";
import CharacterDock from "./CharacterDock";
import { getTheme, getSurface } from "../utils/themes";
import DrawingOverlay from "./DrawingOverlay";
import { startJob, sendToBackground, finishJob, getJobs, useDrawJobs } from "../utils/drawJobs";
import { curatedFor, bankChips } from "../utils/sentenceBank";

// i18n labels carry leading emoji; this screen uses plain text instead
const plain = (str) => String(str).replace(/^[^\p{L}\p{N}\p{M}]+|[^\p{L}\p{N}\p{M}.!?]+$/gu, "");

const SENTENCE_UI = {
  english: { tab: "Sentence", hint: "Type a short sentence", examples: ["I want water", "This is my ball", "The dog is running"] },
  hindi: { tab: "वाक्य", hint: "एक छोटा वाक्य लिखें", examples: ["मुझे पानी चाहिए", "यह मेरी गेंद है", "कुत्ता भाग रहा है"] },
  kannada: { tab: "ವಾಕ್ಯ", hint: "ಒಂದು ಚಿಕ್ಕ ವಾಕ್ಯ ಬರೆಯಿರಿ", examples: ["ನನಗೆ ನೀರು ಬೇಕು", "ಇದು ನನ್ನ ಚೆಂಡು", "ನಾಯಿ ಓಡುತ್ತಿದೆ"] },
};

const NOT_FOUND_UI = {
  english: { ask: "Did you mean one of these?", none: "No, none of these", msg: (w) => `“${w}” doesn’t exist in the dictionary. Please check the spelling and try again.` },
  hindi: { ask: "क्या आपका मतलब इनमें से कोई है?", none: "नहीं, इनमें से कोई नहीं", msg: (w) => `“${w}” शब्दकोश में नहीं है। कृपया वर्तनी जाँचें और फिर से कोशिश करें।` },
  kannada: { ask: "ಇವುಗಳಲ್ಲಿ ಯಾವುದಾದರೂ ನಿಮ್ಮ ಉದ್ದೇಶವೇ?", none: "ಇಲ್ಲ, ಇವುಗಳಲ್ಲಿ ಯಾವುದೂ ಅಲ್ಲ", msg: (w) => `“${w}” ನಿಘಂಟಿನಲ್ಲಿ ಇಲ್ಲ. ದಯವಿಟ್ಟು ಕಾಗುಣಿತ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.` },
};

export default function TherapistInput({ character, language = "english", onWordReady, onSwitchCharacter, darkMode, childId, onOpenProgress }) {
  const [mode, setMode] = useState("text");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [watchId, setWatchId] = useState(null); // the drawing job whose waiting card is on screen
  const mounted = useRef(true);
  const job = useDrawJobs().find((j) => j.id === watchId);
  const [pending, setPending] = useState(null);  // the finished result, held while the reveal plays
  const [notFound, setNotFound] = useState(null); // {word, suggestions, rejected} when the typed word is not in the dictionary
  const [showTranslate, setShowTranslate] = useState(false);
  const [englishWord, setEnglishWord] = useState("");
  const [translating, setTranslating] = useState(false);
  const { isRecording, audioBlob, micError, startRecording, stopRecording, reset } = useAudio();
  const char = CHARACTERS[character];
  const sentenceUi = SENTENCE_UI[language] || SENTENCE_UI.english;
  const nfUi = NOT_FOUND_UI[language] || NOT_FOUND_UI.english;
  const canSubmit = mode === "voice" ? !!audioBlob : mode === "sentence" ? text.trim().split(/\s+/).length > 1 : !!text.trim();
  const th = getTheme(character, darkMode);

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { document.body.style.background = th.bg; document.body.style.transition = "background 0.5s ease"; }, [th.bg]);

  // `override` is a suggested spelling the teacher tapped; the submit button passes a click event, which is ignored.
  const handleSubmit = async (override) => {
    const typed = typeof override === "string" ? override : text;
    const sendText = mode !== "voice" || typeof override === "string"; // a tapped suggestion is text, even after recording
    setNotFound(null);
    setLoading(true);
    let timer;
    let cardShown = false; // is the waiting card up for this request?
    try {
      const curated = sendText && !!curatedFor(typed);
      // The drawing card is only for a picture that really is being drawn, so ask first. Anything else
      // (a saved picture, a library picture, a word that is not a word) just shows the normal loading button.
      // A spoken word has no text yet, so there the card only appears if it is still going after 8 seconds.
      const willDraw = sendText ? await pictureWillDraw({ text: typed, language, curated }) : false;
      const { id, promise } = startJob({
        kind: "new",
        label: sendText ? typed.trim().toLowerCase() : "…",
        run: () => inputWord({ text: sendText ? typed : null, audio: sendText ? null : audioBlob, character, language, mood: "instruction", curated }),
      });
      if (willDraw) { cardShown = true; setWatchId(id); }
      else if (!sendText) timer = setTimeout(() => { if (mounted.current) { cardShown = true; setWatchId((cur) => cur ?? id); } }, 8000);
      const result = await promise;
      clearTimeout(timer);
      if (getJobs().find((j) => j.id === id)?.background) return; // the teacher moved on: a toast announces it
      if (!result || result.error || (!result.word && !result.word_not_found)) {
        // Nothing came back. The waiting card, if it is up, says so; otherwise there is nothing to say.
        if (!cardShown || !mounted.current) { finishJob(id); if (mounted.current) setWatchId(null); }
        return;
      }
      finishJob(id);
      if (!mounted.current) return;
      setWatchId(null);
      if (result.word_not_found) {
        setNotFound({ word: result.word, suggestions: result.suggestions || [], rejected: false });
      } else if (result.image_generated && result.image_base64) {
        setPending(result); // the overlay reveals the picture, then hands the word over
      } else {
        onWordReady(result);
      }
    } catch (err) { console.error(err); } finally {
      clearTimeout(timer);
      if (mounted.current) setLoading(false);
    }
  };

  const finishReveal = () => {
    const r = pending;
    setPending(null);
    if (r) onWordReady(r);
  };

  // The teacher leaves the waiting card: the picture keeps drawing and a toast says when the word is ready.
  const goBackground = () => {
    if (watchId === null) return;
    sendToBackground(watchId);
    setWatchId(null);
    setLoading(false);
    setText("");
    reset();
  };

  const closeFailed = () => {
    if (watchId !== null) finishJob(watchId);
    setWatchId(null);
    setLoading(false);
  };

  const handleTranslate = async () => {
    if (!englishWord.trim()) return;
    setTranslating(true);
    try {
      const data = await translateWord(englishWord, language);
      if (data.translated) {
        setText(data.translated);
        setShowTranslate(false);
        setEnglishWord("");
      }
    } catch (err) { console.error(err); } finally { setTranslating(false); }
  };

    const noticeBox = notFound && (
      <div role="alert" style={{ background: getSurface(darkMode, 0.8), border: `1.5px solid ${th.accent}55`, borderRadius: "14px", padding: "14px", marginBottom: "12px", color: th.text, fontFamily: "Nunito, sans-serif" }}>
        {notFound.suggestions.length > 0 && !notFound.rejected ? (
          <>
            <p style={{ margin: "0 0 10px", fontWeight: 700, fontSize: "0.95rem" }}>{nfUi.ask}</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {notFound.suggestions.map((sg) => (
                <button key={sg} onClick={() => { setText(sg); handleSubmit(sg); }} style={{ background: th.accent, color: "#fff", border: "none", borderRadius: "999px", padding: "8px 16px", fontSize: "0.95rem", fontWeight: 700, cursor: "pointer", fontFamily: "Nunito, sans-serif" }}>{sg}</button>
              ))}
              <button onClick={() => setNotFound({ ...notFound, rejected: true })} style={{ background: "transparent", color: th.sub, border: `1.5px solid ${th.accent}44`, borderRadius: "999px", padding: "8px 16px", fontSize: "0.9rem", fontWeight: 600, cursor: "pointer", fontFamily: "Nunito, sans-serif" }}>{nfUi.none}</button>
            </div>
          </>
        ) : (
          <p style={{ margin: 0, fontWeight: 700, fontSize: "0.95rem" }}>{notFound.word ? nfUi.msg(notFound.word) : "I couldn’t hear a word. Please record again."}</p>
        )}
      </div>
    );

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", padding: "12px 14px", position: "relative" }}>
      {(job || pending) && (
        <DrawingOverlay
          language={language}
          buddyName={char.name}
          accent={th.accent}
          kind="new"
          startedAt={job?.startedAt}
          failed={!pending && job?.status === "error"}
          image={pending ? `data:image/png;base64,${pending.image_base64}` : null}
          onBackground={goBackground}
          onClose={closeFailed}
          onDone={finishReveal}
        />
      )}
      <CharacterBackdrop character={character || "BOLT"} />
      <div className="screen-l" style={{ width: "100%", position: "relative", zIndex: 1 }}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
          <CharacterDock
            character={character}
            language={language}
            darkMode={darkMode}
            size={72}
            onSelect={onSwitchCharacter}
            nameSuffix={<em style={{ color: th.sub, fontStyle: "normal", font: "700 0.78rem Nunito, sans-serif", letterSpacing: "0.14em", textTransform: "uppercase" }}>{t(language, "teachingWith")}</em>}
          />
        </div>

        <div className={`pick-grid pick-even${mode === "text" ? "" : " pick-solo"}`}>
        <div className="pick-main pick-panel" style={{ background: `linear-gradient(165deg, ${th.accent}33 0%, ${th.card} 55%, ${th.bg} 100%)`, borderColor: `${th.accent}55` }}>
        <h1 style={{ fontFamily: "Fraunces, serif", fontSize: "1.55rem", fontWeight: 700, color: th.text, margin: "0 0 8px" }}>{t(language, "whatWord", char.name)}</h1>

        {/* Mode toggle */}
        <div style={{ display: "flex", gap: "8px", marginBottom: "8px", background: th.card, borderRadius: "14px", padding: "4px" }}>
          {[["text", plain(t(language, "typeWord"))], ["voice", plain(t(language, "sayWord"))], ["sentence", plain(sentenceUi.tab)]].map(([m, label]) => (
            <button key={m} onClick={() => { setMode(m); setText(""); setNotFound(null); reset(); }} style={{ flex: 1, background: mode === m ? getSurface(darkMode, 0.9) : "transparent", color: mode === m ? th.text : th.sub, border: "none", borderRadius: "10px", padding: "10px", fontSize: "0.85rem", fontWeight: 600, cursor: "pointer", transition: "all 0.2s", fontFamily: "Nunito, sans-serif" }}>
              {label}
            </button>
          ))}
        </div>

        {/* Text input */}
        {mode === "text" && (
          <>
            <input id="hint-word-input" value={text} onChange={(e) => { setText(e.target.value); setNotFound(null); }}
              placeholder={t(language, "wordPlaceholder")}
              style={{ width: "100%", background: getSurface(darkMode, 0.8), border: `1.5px solid ${th.accent}44`, borderRadius: "14px", padding: "16px", color: th.text, fontSize: "1.1rem", outline: "none", fontFamily: "Nunito, sans-serif", fontWeight: 700, marginBottom: "10px", boxSizing: "border-box" }}
              onKeyDown={(e) => e.key === "Enter" && text.trim() && handleSubmit()} />

            {noticeBox}

            {/* Translate from English button — show for Hindi/Kannada */}
            {language !== "english" && (
              <button onClick={() => setShowTranslate(!showTranslate)} style={{ background: "transparent", border: `1.5px solid ${th.accent}44`, borderRadius: "10px", padding: "8px 14px", color: th.ink, fontSize: "0.84rem", fontWeight: 600, cursor: "pointer", fontFamily: "Nunito, sans-serif", marginBottom: "12px" }}>
                {plain(t(language, "translateFromEnglish"))}
              </button>
            )}

            {showTranslate && (
              <div style={{ background: getSurface(darkMode, 0.8), border: `1.5px solid ${th.accent}33`, borderRadius: "14px", padding: "14px", marginBottom: "12px", display: "flex", gap: "8px" }}>
                <input value={englishWord} onChange={(e) => setEnglishWord(e.target.value)}
                  placeholder={t(language, "enterEnglish")}
                  style={{ flex: 1, background: "transparent", border: `1px solid ${th.accent}33`, borderRadius: "8px", padding: "10px", color: th.text, fontSize: "0.9rem", outline: "none", fontFamily: "Nunito, sans-serif" }}
                  onKeyDown={(e) => e.key === "Enter" && handleTranslate()} />
                <button onClick={handleTranslate} disabled={translating} style={{ background: th.accent, border: "none", borderRadius: "8px", padding: "10px 16px", color: "#fff", fontSize: "0.85rem", fontWeight: 600, cursor: "pointer", fontFamily: "Nunito, sans-serif" }}>
                  {translating ? "..." : t(language, "translate")}
                </button>
              </div>
            )}
          </>
        )}

        {/* Sentence input */}
        {mode === "sentence" && (
          <div style={{ marginBottom: "16px" }}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder={sentenceUi.hint} maxLength={200}
              onKeyDown={(e) => e.key === "Enter" && canSubmit && handleSubmit()}
              style={{ width: "100%", background: getSurface(darkMode, 0.8), border: `1.5px solid ${th.accent}44`, borderRadius: "14px", padding: "16px", color: th.text, fontSize: "1.1rem", outline: "none", fontFamily: "Nunito, sans-serif", fontWeight: 700, marginBottom: "10px", boxSizing: "border-box" }} />
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {[...new Set([...sentenceUi.examples, ...bankChips(language, 6)])].slice(0, 6).map(ex => (
                <button key={ex} onClick={() => setText(ex)} style={{ background: th.card, border: `1.5px solid ${th.accent}44`, borderRadius: "999px", padding: "8px 14px", color: th.text, fontSize: "0.9rem", fontWeight: 600, cursor: "pointer", fontFamily: "Nunito, sans-serif" }}>{ex}</button>
              ))}
            </div>
          </div>
        )}

        {/* Voice input */}
        {mode === "voice" && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "20px", marginBottom: "16px", padding: "28px", background: getSurface(darkMode, 0.7), border: `1.5px solid ${th.accent}33`, borderRadius: "18px" }}>
            {!audioBlob ? (
              <>
                <div role="button" tabIndex={0} aria-label={isRecording ? t(language, "recordStop") : t(language, "recordTap")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); (isRecording ? stopRecording : startRecording)(); } }} onClick={isRecording ? stopRecording : startRecording} style={{ width: "90px", height: "90px", borderRadius: "50%", background: isRecording ? "#FF6B6B" : th.accent, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: isRecording ? "0 0 30px #FF6B6B44" : `0 4px 20px ${th.accent}44` }}>
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="white">
                    <path d="M12 1a4 4 0 0 1 4 4v7a4 4 0 0 1-8 0V5a4 4 0 0 1 4-4z"/>
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" fill="none" stroke="white" strokeWidth="2"/>
                    <line x1="12" y1="19" x2="12" y2="23" stroke="white" strokeWidth="2"/>
                    <line x1="8" y1="23" x2="16" y2="23" stroke="white" strokeWidth="2"/>
                  </svg>
                </div>
                <p style={{ color: th.sub, fontSize: "0.85rem", fontWeight: 600 }}>{isRecording ? t(language, "recordStop") : t(language, "recordTap")}</p>
                <MicNotice error={micError} language={language} color={th.text} border={th.accent} />
              </>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "12px" }}>
                <div style={{ width: "56px", height: "56px", borderRadius: "50%", background: "#E8F7EE", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.8rem", color: "#2E9E5B", fontWeight: 900 }}>✓</div>
                <p style={{ color: th.text, fontSize: "0.9rem", fontWeight: 600, fontFamily: "Nunito, sans-serif" }}>{t(language, "wordRecorded")}</p>
                <button onClick={reset} style={{ background: "transparent", color: th.sub, border: `1.5px solid ${th.accent}44`, borderRadius: "8px", padding: "8px 16px", fontSize: "0.8rem", cursor: "pointer", fontFamily: "Nunito, sans-serif", fontWeight: 600 }}>{t(language, "recordAgain")}</button>
              </div>
            )}
          </div>
        )}

        {mode === "voice" && noticeBox}

        <div className="pick-stage" aria-hidden="true">
          <img src={char.image} alt="" />
        </div>

        {/* Submit */}
        <div className="pick-submit">
        <button id="hint-word-submit" onClick={handleSubmit} disabled={loading || !canSubmit} style={{ width: "100%", padding: "18px", background: loading || !canSubmit ? "rgba(0,0,0,0.08)" : th.accent, color: loading || !canSubmit ? th.sub : "#fff", border: "none", borderRadius: "16px", fontFamily: "Nunito, sans-serif", fontSize: "1.1rem", fontWeight: 800, cursor: "pointer", transition: "all 0.2s", boxShadow: loading || !canSubmit ? "none" : `0 4px 20px ${th.accent}44` }}>
          {loading ? plain(t(language, "preparing")) : plain(t(language, "letTeach", char.name))}
        </button>
        </div>
        </div>
        {mode === "text" && (
          <div className="pick-side pick-panel" style={{ borderColor: `${th.accent}55`, background: `linear-gradient(165deg, ${th.card}CC 0%, ${th.bg} 100%)` }}>
            <WordPicker language={language} value={text} onPick={setText} th={th} darkMode={darkMode} />
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
