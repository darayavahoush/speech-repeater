import { useEffect, useState } from "react";
import { CHARACTERS } from "../assets/characters";
import CharacterBackdrop from "./CharacterBackdrop";
import { playBase64Audio } from "../utils/api";
import { t, uiLang } from "../utils/i18n";
import { friendlyPhoneme } from "../utils/phonemeMap";
import { displayPhoneme } from "../utils/phonemeMapIndic";
import { getTheme, getSurface } from "../utils/themes";
import { API_BASE } from "../utils/config";

export default function ResultScreen({ character, language = "english", result, onRetry, onNextWord, onDrill, childAudioUrl, darkMode }) {
  const char = CHARACTERS[character];
  const th = getTheme(character, darkMode);
  const score = result?.composite_score ?? 0;
  const matches = result?.phoneme_scores?.matches ?? [];
  const encouragement = result?.encouragement ?? {};
  const acousticTips = result?.acoustic_tips ?? [];
  const [playingChar, setPlayingChar] = useState(false);
  const [playingChild, setPlayingChild] = useState(false);

  useEffect(() => { document.body.style.background = th.bg; document.body.style.transition = "background 0.5s ease"; }, [th.bg]);

  const scoreColor = score >= 80 ? "#4CAF7D" : score >= 60 ? "#E8A020" : "#E05555";
  const scoreBg = score >= 80 ? "#E8F7EE" : score >= 60 ? "#FDF3E0" : "#FDEAEA";
  const scoreLabel = score >= 80 ? t(language, "excellent") : score >= 60 ? t(language, "goodEffort") : t(language, "keepTrying");

  useEffect(() => {
    if (result?.character_response_audio) {
      setTimeout(() => {
        setPlayingChar(true);
        const audio = playBase64Audio(result.character_response_audio);
        audio.onended = () => setPlayingChar(false);
      }, 400);
    }
  }, []);

  const playChildAudio = () => {
    if (!childAudioUrl) return;
    setPlayingChild(true);
    const audio = new Audio(childAudioUrl);
    audio.play();
    audio.onended = () => setPlayingChild(false);
  };

  const playCharAudio = () => {
    if (!result?.character_response_audio) return;
    setPlayingChar(true);
    const audio = playBase64Audio(result.character_response_audio);
    audio.onended = () => setPlayingChar(false);
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", padding: "24px 20px", position: "relative" }}>
      <CharacterBackdrop character={character || "BOLT"} />
      <div style={{ width: "100%", maxWidth: "480px", display: "flex", flexDirection: "column", gap: "14px", position: "relative", zIndex: 1 }}>

        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <img src={char.image} alt={char.name} style={{ width: "88px", height: "88px", objectFit: "cover", animation: "float 2.4s ease-in-out infinite" }} />
          <span style={{ color: th.text, fontWeight: 800, fontSize: "0.95rem", fontFamily: "Nunito, sans-serif" }}>{t(language, "characterSays", char.name)}</span>
        </div>

        <div style={{ background: getSurface(darkMode, 0.8), border: `1.5px solid ${th.accent}33`, borderRadius: "18px", padding: "20px", boxShadow: `0 4px 20px ${th.accent}15` }}>
          <p style={{ fontFamily: "Nunito, sans-serif", fontSize: "1.1rem", fontWeight: 700, color: th.text, margin: 0, lineHeight: 1.5 }}>
            {encouragement.message}
          </p>
        </div>

        <div style={{ background: getSurface(darkMode, 0.8), border: `1.5px solid ${th.accent}33`, borderRadius: "20px", padding: "22px", boxShadow: `0 4px 20px ${th.accent}15` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
            <div>
              <p style={{ color: th.sub, fontSize: "0.8rem", letterSpacing: "0.12em", margin: "0 0 4px 0", fontWeight: 700, textTransform: language === "english" ? "uppercase" : "none" }}>{t(language, "overallScore")}</p>
              <p style={{ fontFamily: "Nunito, sans-serif", fontSize: "3rem", fontWeight: 900, color: scoreColor, margin: 0, lineHeight: 1 }}>{Math.round(score)}%</p>
            </div>
            <div style={{ background: scoreBg, borderRadius: "14px", padding: "10px 16px", textAlign: "center" }}>
              <p style={{ color: scoreColor, fontSize: "0.9rem", fontWeight: 800, margin: 0, fontFamily: "Nunito, sans-serif" }}>{scoreLabel}</p>
            </div>
          </div>

          <p style={{ color: th.sub, fontSize: "0.8rem", letterSpacing: "0.12em", margin: "0 0 10px 0", fontWeight: 700, textTransform: language === "english" ? "uppercase" : "none" }}>{t(language, "phonemeBreakdown")}</p>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "16px" }}>
            {matches.map((m, i) => (
              <div key={i} style={{ background: m.correct ? "#E8F7EE" : "#FDEAEA", border: `1.5px solid ${m.correct ? "#4CAF7D44" : "#E0555544"}`, borderRadius: "10px", padding: "8px 12px", textAlign: "center", minWidth: "48px" }}>
                <p style={{ fontFamily: "Nunito, sans-serif", fontSize: "1rem", color: m.correct ? "#1F7A4D" : "#B42323", margin: 0, fontWeight: 900 }}><span aria-label={m.correct ? "correct" : "needs practice"}>{m.correct ? "✓ " : "✗ "}</span>{language === "english" ? friendlyPhoneme(m.expected) : (displayPhoneme(m.expected, language)?.label || m.expected)}</p>
                <p style={{ fontFamily: "JetBrains Mono, monospace", fontSize: "0.8rem", color: "#5A4A42", margin: "2px 0 0 0" }}>/{m.expected}/</p>
                {!m.correct && <p style={{ fontFamily: "Nunito, sans-serif", fontSize: "0.8rem", color: "#B42323", margin: "2px 0 0 0" }}>{t(language, "heardSound")} {m.detected ? (language === "english" ? friendlyPhoneme(m.detected) : displayPhoneme(m.detected, language)?.label) : "—"}</p>}
              </div>
            ))}
          </div>

          <div style={{ borderTop: `1px solid ${th.accent}22`, paddingTop: "14px" }}>
            <p style={{ color: th.sub, fontSize: "0.8rem", letterSpacing: "0.12em", margin: "0 0 4px 0", fontWeight: 700, textTransform: language === "english" ? "uppercase" : "none" }}>{t(language, "heard")}</p>
            <p style={{ fontFamily: "Nunito, sans-serif", color: th.text, fontSize: "1rem", margin: 0, fontWeight: 700 }}>"{result?.transcript}"</p>
          </div>
        </div>

        <div style={{ background: getSurface(darkMode, 0.8), border: `1.5px solid ${th.accent}33`, borderRadius: "16px", padding: "16px" }}>
          <p style={{ color: th.sub, fontSize: "0.8rem", letterSpacing: "0.12em", margin: "0 0 12px 0", fontWeight: 700, textTransform: language === "english" ? "uppercase" : "none" }}>{t(language, "compareVoices")}</p>
          <div style={{ display: "flex", gap: "10px" }}>
            <button onClick={playChildAudio} disabled={playingChild || !childAudioUrl} style={{ flex: 1, background: "transparent", border: `1.5px solid ${th.accent}44`, borderRadius: "10px", padding: "12px", color: th.sub, fontSize: "0.8rem", cursor: "pointer", fontWeight: 700, fontFamily: "Nunito, sans-serif" }}>
              {playingChild ? "..." : t(language, "yourVoice")}
            </button>
            <button onClick={playCharAudio} disabled={playingChar} style={{ flex: 1, background: "transparent", border: `1.5px solid ${th.accent}66`, borderRadius: "10px", padding: "12px", color: th.accent, fontSize: "0.8rem", cursor: "pointer", fontWeight: 700, fontFamily: "Nunito, sans-serif" }}>
              {playingChar ? "..." : `🔊 ${char.name}`}
            </button>
          </div>
        </div>

        {acousticTips.length > 0 && score < 80 && (
          <div style={{ background: getSurface(darkMode, 0.8), border: `1.5px solid ${th.accent}33`, borderRadius: "16px", padding: "16px" }}>
            <p style={{ color: th.sub, fontSize: "0.8rem", letterSpacing: "0.12em", margin: "0 0 10px 0", fontWeight: 700, textTransform: language === "english" ? "uppercase" : "none" }}>{t(language, "voiceTips")}</p>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {acousticTips.map((tip, i) => (
                <p key={i} style={{ color: th.text, fontSize: "0.85rem", margin: 0, lineHeight: 1.6, paddingLeft: "12px", borderLeft: `3px solid ${th.accent}` }}>{tip.tip}</p>
              ))}
            </div>
          </div>
        )}

        {score < 80 && matches.filter(m => !m.correct).length > 0 && (
          <PhonemeHelp matches={matches} char={char} th={th} language={language} darkMode={darkMode} />
        )}

        {result?.feedback && (
          <div style={{ background: getSurface(darkMode, 0.8), border: `1.5px solid ${th.accent}33`, borderRadius: "16px", padding: "16px" }}>
            <p style={{ color: th.sub, fontSize: "0.8rem", letterSpacing: "0.12em", margin: "0 0 8px 0", fontWeight: 700, textTransform: language === "english" ? "uppercase" : "none" }}>{t(language, "feedback")}</p>
            <p style={{ color: th.text, fontSize: "0.875rem", margin: 0, lineHeight: 1.6 }}>{result.feedback}</p>
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "4px" }}>
          {encouragement.action === "next_word" && (
            <button id="hint-result-action" onClick={onNextWord} style={{ background: th.accent, border: "none", borderRadius: "16px", padding: "18px", fontFamily: "Nunito, sans-serif", fontSize: "1.1rem", fontWeight: 900, color: "#fff", cursor: "pointer", boxShadow: `0 4px 20px ${th.accent}44` }}>
              {t(language, "nextWord")}
            </button>
          )}
          {(encouragement.action === "retry" || encouragement.action === "drill" || encouragement.action === "support") && (
            <>
              <button id="hint-result-action" onClick={onRetry} style={{ background: th.accent, border: "none", borderRadius: "16px", padding: "18px", fontFamily: "Nunito, sans-serif", fontSize: "1.1rem", fontWeight: 900, color: "#fff", cursor: "pointer", boxShadow: `0 4px 20px ${th.accent}44` }}>
                {t(language, "tryAgainBtn")}
              </button>
              {result?.drill_sequence?.length > 0 && (
                <button onClick={onDrill} style={{ background: getSurface(darkMode, 0.8), border: `1.5px solid ${th.accent}66`, borderRadius: "14px", padding: "14px", color: th.accent, fontSize: "0.9rem", fontWeight: 700, cursor: "pointer", fontFamily: "Nunito, sans-serif" }}>
                  {t(language, "practiseSounds")}
                </button>
              )}
            </>
          )}
          <button onClick={onNextWord} style={{ background: "transparent", border: `1.5px solid ${th.accent}44`, borderRadius: "12px", padding: "12px", color: th.sub, fontSize: "0.85rem", cursor: "pointer", fontFamily: "Nunito, sans-serif", fontWeight: 600 }}>
            {t(language, "skipNext")}
          </button>
        </div>
      </div>
    </div>
  );
}

function PhonemeHelp({ matches, char, th, language = "english", darkMode }) {
  const [cards, setCards] = useState({});
  const wrongPhonemes = matches.filter(m => !m.correct).map(m => m.expected);

  useEffect(() => {
    wrongPhonemes.forEach(async (ph) => {
      if (!cards[ph]) {
        try {
          const res = await fetch(`${API_BASE}/phoneme-card/${ph}?language=${uiLang(language)}`);
          const data = await res.json();
          setCards(prev => ({ ...prev, [ph]: data }));
        } catch {}
      }
    });
  }, [uiLang(language)]);

  if (wrongPhonemes.length === 0) return null;

  return (
    <div style={{ background: getSurface(darkMode, 0.8), border: `1.5px solid ${th.accent}33`, borderRadius: "16px", padding: "16px", display: "flex", flexDirection: "column", gap: "14px" }}>
      <p style={{ color: th.sub, fontSize: "0.8rem", letterSpacing: "0.12em", margin: 0, fontWeight: 700, textTransform: language === "english" ? "uppercase" : "none" }}>{t(language, "howToFix")}</p>
      {wrongPhonemes.map((ph, i) => {
        const card = cards[ph];
        return (
          <div key={i} style={{ display: "flex", flexDirection: "column", gap: "10px", paddingBottom: "14px", borderBottom: i < wrongPhonemes.length - 1 ? `1px solid ${th.accent}22` : "none" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ fontFamily: "JetBrains Mono, monospace", fontSize: "1.4rem", color: th.accent, fontWeight: 700 }}>/{ph}/</span>
              {card && <span style={{ color: th.text, fontSize: "0.85rem", fontFamily: "Nunito, sans-serif", fontWeight: 700 }}>{card.name}</span>}
            </div>
            {card?.mouth_svg && <div style={{ width: "200px", height: "120px", alignSelf: "center" }} dangerouslySetInnerHTML={{ __html: card.mouth_svg }} />}
            {card?.tip && <p style={{ color: th.text, fontSize: "0.85rem", margin: 0, lineHeight: 1.6, paddingLeft: "12px", borderLeft: `3px solid ${th.accent}` }}>{card.tip}</p>}
            {card?.tongue && <p style={{ color: th.sub, fontSize: "0.8rem", margin: 0, lineHeight: 1.6, paddingLeft: "12px", borderLeft: `3px solid ${th.accent}88` }}><span style={{ fontWeight: 800 }}>{t(language, "tongue")}</span>{card.tongue}</p>}
            {card?.example_word && <p style={{ color: th.sub, fontSize: "0.84rem", margin: 0 }}>{t(language, "exampleLabel")} <span style={{ color: th.text, fontFamily: "Nunito, sans-serif", fontWeight: 700 }}>{card.example_word}</span></p>}
          </div>
        );
      })}
    </div>
  );
}
