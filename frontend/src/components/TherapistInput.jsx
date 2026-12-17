import { useState, useEffect } from "react";
import { CHARACTERS } from "../assets/characters";
import CharacterBackdrop from "./CharacterBackdrop";
import { useAudio } from "../hooks/useAudio";
import { inputWord, translateWord } from "../utils/api";
import { t } from "../utils/i18n";
import WordPicker from "./WordPicker";
import { getTheme, getSurface } from "../utils/themes";

const SENTENCE_UI = {
  english: { tab: "Sentence", hint: "Type a short sentence", examples: ["I want water", "This is my ball", "The dog is running"] },
  hindi: { tab: "वाक्य", hint: "एक छोटा वाक्य लिखें", examples: ["मुझे पानी चाहिए", "यह मेरी गेंद है", "कुत्ता भाग रहा है"] },
  kannada: { tab: "ವಾಕ್ಯ", hint: "ಒಂದು ಚಿಕ್ಕ ವಾಕ್ಯ ಬರೆಯಿರಿ", examples: ["ನನಗೆ ನೀರು ಬೇಕು", "ಇದು ನನ್ನ ಚೆಂಡು", "ನಾಯಿ ಓಡುತ್ತಿದೆ"] },
};

export default function TherapistInput({ character, language = "english", onWordReady, onSwitchCharacter, darkMode, childId, onOpenProgress }) {
  const [mode, setMode] = useState("text");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [showSwitcher, setShowSwitcher] = useState(false);
  const [showTranslate, setShowTranslate] = useState(false);
  const [englishWord, setEnglishWord] = useState("");
  const [translating, setTranslating] = useState(false);
  const { isRecording, audioBlob, startRecording, stopRecording, reset } = useAudio();
  const char = CHARACTERS[character];
  const sentenceUi = SENTENCE_UI[language] || SENTENCE_UI.english;
  const canSubmit = mode === "voice" ? !!audioBlob : mode === "sentence" ? text.trim().split(/\s+/).length > 1 : !!text.trim();
  const th = getTheme(character, darkMode);

  useEffect(() => { document.body.style.background = th.bg; document.body.style.transition = "background 0.5s ease"; }, [th.bg]);

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const result = await inputWord({
        text: mode !== "voice" ? text : null,
        audio: mode === "voice" ? audioBlob : null,
        character, language, mood: "instruction",
      });
      onWordReady(result);
    } catch (err) { console.error(err); } finally { setLoading(false); }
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

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", padding: "24px 20px", position: "relative" }}>
      <CharacterBackdrop character={character || "BOLT"} />
      <div className="screen-m" style={{ width: "100%", position: "relative", zIndex: 1 }}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "24px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <img src={char.image} alt={char.name} style={{ width: "88px", height: "88px", objectFit: "cover", animation: "float 2.4s ease-in-out infinite" }} />
            <div>
              <p style={{ color: th.sub, fontSize: "0.84rem", fontWeight: 700, letterSpacing: "0.1em", margin: 0, textTransform: "uppercase" }}>{t(language, "teachingWith")}</p>
              <h2 style={{ fontFamily: "Nunito, sans-serif", fontSize: "1.2rem", fontWeight: 900, color: th.text, margin: 0 }}>{char.name}</h2>
            </div>
          </div>
          <button onClick={() => setShowSwitcher(!showSwitcher)} style={{ background: th.card, border: `1.5px solid ${th.accent}44`, borderRadius: "12px", padding: "8px 14px", color: th.sub, fontSize: "0.84rem", fontWeight: 700, cursor: "pointer", fontFamily: "Nunito, sans-serif" }}>
            {t(language, "switchCharacter")}
          </button>
        </div>

        {/* Character switcher */}
        {showSwitcher && (
          <div style={{ background: getSurface(darkMode, 0.9), border: `1.5px solid ${th.accent}33`, borderRadius: "18px", padding: "16px", marginBottom: "16px" }}>
            <p style={{ color: th.sub, fontSize: "0.8rem", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", margin: "0 0 12px 0" }}>{t(language, "switchFriend")}</p>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              {Object.values(CHARACTERS).map(c => (
                <button key={c.id} onClick={() => { onSwitchCharacter(c.id); setShowSwitcher(false); }} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", background: c.id === character ? getTheme(c.id, darkMode).card : "transparent", border: `1.5px solid ${c.id === character ? getTheme(c.id, darkMode).accent : "rgba(0,0,0,0.08)"}`, borderRadius: "12px", padding: "8px 12px", cursor: "pointer" }}>
                  <img src={c.image} alt={c.name} style={{ width: "36px", height: "36px", objectFit: "cover" }} />
                  <span style={{ fontSize: "0.8rem", fontWeight: 700, color: getTheme(c.id, darkMode).text, fontFamily: "Nunito, sans-serif" }}>{c.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}


        {/* Question */}
        <div style={{ marginBottom: "20px" }}>
          <h1 style={{ fontFamily: "Nunito, sans-serif", fontSize: "1.4rem", fontWeight: 900, color: th.text, margin: "0 0 4px 0" }}>
            {t(language, "whatWord", char.name)}
          </h1>
          <p style={{ color: th.sub, fontSize: "0.85rem", margin: 0 }}>{t(language, "typeOrSay")}</p>
        </div>

        {/* Mode toggle */}
        <div style={{ display: "flex", gap: "8px", marginBottom: "16px", background: th.card, borderRadius: "14px", padding: "4px" }}>
          {[["text", t(language, "typeWord")], ["voice", t(language, "sayWord")], ["sentence", sentenceUi.tab]].map(([m, label]) => (
            <button key={m} onClick={() => { setMode(m); setText(""); reset(); }} style={{ flex: 1, background: mode === m ? getSurface(darkMode, 0.9) : "transparent", color: mode === m ? th.text : th.sub, border: "none", borderRadius: "10px", padding: "10px", fontSize: "0.85rem", fontWeight: 700, cursor: "pointer", transition: "all 0.2s", fontFamily: "Nunito, sans-serif" }}>
              {label}
            </button>
          ))}
        </div>

        {/* Text input */}
        {mode === "text" && (
          <>
            <input id="hint-word-input" value={text} onChange={(e) => setText(e.target.value)}
              placeholder={t(language, "wordPlaceholder")}
              style={{ width: "100%", background: getSurface(darkMode, 0.8), border: `1.5px solid ${th.accent}44`, borderRadius: "14px", padding: "16px", color: th.text, fontSize: "1.1rem", outline: "none", fontFamily: "Nunito, sans-serif", fontWeight: 700, marginBottom: "10px", boxSizing: "border-box" }}
              onKeyDown={(e) => e.key === "Enter" && text.trim() && handleSubmit()} />

            {/* Translate from English button — show for Hindi/Kannada */}
            {language !== "english" && (
              <button onClick={() => setShowTranslate(!showTranslate)} style={{ background: "transparent", border: `1.5px solid ${th.accent}44`, borderRadius: "10px", padding: "8px 14px", color: th.accent, fontSize: "0.84rem", fontWeight: 700, cursor: "pointer", fontFamily: "Nunito, sans-serif", marginBottom: "12px" }}>
                🔤 {t(language, "translateFromEnglish")}
              </button>
            )}

            {showTranslate && (
              <div style={{ background: getSurface(darkMode, 0.8), border: `1.5px solid ${th.accent}33`, borderRadius: "14px", padding: "14px", marginBottom: "12px", display: "flex", gap: "8px" }}>
                <input value={englishWord} onChange={(e) => setEnglishWord(e.target.value)}
                  placeholder={t(language, "enterEnglish")}
                  style={{ flex: 1, background: "transparent", border: `1px solid ${th.accent}33`, borderRadius: "8px", padding: "10px", color: th.text, fontSize: "0.9rem", outline: "none", fontFamily: "Nunito, sans-serif" }}
                  onKeyDown={(e) => e.key === "Enter" && handleTranslate()} />
                <button onClick={handleTranslate} disabled={translating} style={{ background: th.accent, border: "none", borderRadius: "8px", padding: "10px 16px", color: "#fff", fontSize: "0.85rem", fontWeight: 700, cursor: "pointer", fontFamily: "Nunito, sans-serif" }}>
                  {translating ? "..." : t(language, "translate")}
                </button>
              </div>
            )}

            <WordPicker language={language} value={text} onPick={setText} th={th} darkMode={darkMode} />
          </>
        )}

        {/* Sentence input */}
        {mode === "sentence" && (
          <div style={{ marginBottom: "16px" }}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder={sentenceUi.hint} maxLength={200}
              onKeyDown={(e) => e.key === "Enter" && canSubmit && handleSubmit()}
              style={{ width: "100%", background: getSurface(darkMode, 0.8), border: `1.5px solid ${th.accent}44`, borderRadius: "14px", padding: "16px", color: th.text, fontSize: "1.1rem", outline: "none", fontFamily: "Nunito, sans-serif", fontWeight: 700, marginBottom: "10px", boxSizing: "border-box" }} />
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {sentenceUi.examples.map(ex => (
                <button key={ex} onClick={() => setText(ex)} style={{ background: th.card, border: `1.5px solid ${th.accent}44`, borderRadius: "999px", padding: "8px 14px", color: th.text, fontSize: "0.9rem", fontWeight: 700, cursor: "pointer", fontFamily: "Nunito, sans-serif" }}>{ex}</button>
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
              </>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "12px" }}>
                <div style={{ width: "56px", height: "56px", borderRadius: "50%", background: "#E8F7EE", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.8rem" }}>✅</div>
                <p style={{ color: th.text, fontSize: "0.9rem", fontWeight: 700, fontFamily: "Nunito, sans-serif" }}>{t(language, "wordRecorded")}</p>
                <button onClick={reset} style={{ background: "transparent", color: th.sub, border: `1.5px solid ${th.accent}44`, borderRadius: "8px", padding: "8px 16px", fontSize: "0.8rem", cursor: "pointer", fontFamily: "Nunito, sans-serif", fontWeight: 600 }}>{t(language, "recordAgain")}</button>
              </div>
            )}
          </div>
        )}

        {/* Submit */}
        <button id="hint-word-submit" onClick={handleSubmit} disabled={loading || !canSubmit} style={{ width: "100%", padding: "18px", background: loading || !canSubmit ? "rgba(0,0,0,0.08)" : th.accent, color: loading || !canSubmit ? th.sub : "#fff", border: "none", borderRadius: "16px", fontFamily: "Nunito, sans-serif", fontSize: "1.1rem", fontWeight: 900, cursor: "pointer", transition: "all 0.2s", boxShadow: loading || !canSubmit ? "none" : `0 4px 20px ${th.accent}44` }}>
          {loading ? t(language, "preparing") : t(language, "letTeach", char.name)}
        </button>
      </div>
    </div>
  );
}
