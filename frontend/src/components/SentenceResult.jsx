import { useEffect, useState } from "react";
import { uiLang } from "../utils/i18n";
import { getTheme } from "../utils/themes";
import { CHARACTERS } from "../assets/characters";
import { pictureFor } from "../utils/sentencePictures";
import CharacterBackdrop from "./CharacterBackdrop";

const TEXT = {
  english: { title: "Your sentence", tap: "Tap a glowing word to practise it", good: "Said well", practise: "Practise", missed: "Missed", extra: "Extra word", again: "Try again", next: "New sentence", all: "Every word was perfect!", tiers: ["Let's try again!", "Nice try!", "Great job!", "Amazing!"] },
  hindi: { title: "आपका वाक्य", tap: "चमकते शब्द को दबाकर अभ्यास करें", good: "अच्छा बोला", practise: "अभ्यास करें", missed: "छूट गया", extra: "अतिरिक्त शब्द", again: "फिर कोशिश करें", next: "नया वाक्य", all: "हर शब्द एकदम सही!", tiers: ["फिर से कोशिश करें!", "अच्छी कोशिश!", "बहुत बढ़िया!", "शानदार!"] },
  kannada: { title: "ನಿಮ್ಮ ವಾಕ್ಯ", tap: "ಹೊಳೆಯುವ ಪದವನ್ನು ಒತ್ತಿ ಅಭ್ಯಾಸ ಮಾಡಿ", good: "ಚೆನ್ನಾಗಿ ಹೇಳಿದಿರಿ", practise: "ಅಭ್ಯಾಸ ಮಾಡಿ", missed: "ಬಿಟ್ಟುಹೋಗಿದೆ", extra: "ಹೆಚ್ಚುವರಿ ಪದ", again: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ", next: "ಹೊಸ ವಾಕ್ಯ", all: "ಪ್ರತಿ ಪದವೂ ಸರಿಯಾಗಿತ್ತು!", tiers: ["ಮತ್ತೆ ಪ್ರಯತ್ನಿಸೋಣ!", "ಒಳ್ಳೆಯ ಪ್ರಯತ್ನ!", "ತುಂಬಾ ಚೆನ್ನಾಗಿದೆ!", "ಅದ್ಭುತ!"] },
};
const ICON = { good: "✓", practise: "!", missed: "✕", extra: "+" };
const CONFETTI = ["#F5C542", "#FF7A7A", "#6EDC9A", "#6FB7FF", "#C293E0", "#FF9A5A"];

function palette(dark) {
  return {
    good: dark ? "#6EDC9A" : "#1F7A48",
    practise: dark ? "#FFB45A" : "#B25E0E",
    missed: dark ? "#FF7A7A" : "#B83232",
    extra: dark ? "#aaa" : "#777",
  };
}

export default function SentenceResult({ result, character, language, darkMode, onPractise, onRetry, onNext }) {
  const s = TEXT[uiLang(language)] || TEXT.english;
  const th = getTheme(character, darkMode);
  const char = CHARACTERS[character];
  const C = palette(darkMode);
  const score = Math.max(0, Math.min(100, Math.round(result.composite_score || 0)));
  const tier = score >= 90 ? 3 : score >= 70 ? 2 : score >= 40 ? 1 : 0;
  const ringColor = [C.missed, C.practise, th.accent, C.good][tier];
  const stars = score >= 90 ? 5 : score >= 75 ? 4 : score >= 55 ? 3 : score >= 35 ? 2 : 1;
  const words = result.sentence_words || [];
  const needsWork = words.some((w) => w.status === "practise" || w.status === "missed");

  const [shown, setShown] = useState(false);
  useEffect(() => { document.body.style.background = th.bg; const id = requestAnimationFrame(() => setShown(true)); return () => cancelAnimationFrame(id); }, [th.bg]);

  const R = 78, CIRC = 2 * Math.PI * R;
  const offset = shown ? CIRC * (1 - score / 100) : CIRC;

  const pill = (primary) => ({
    padding: "14px 26px", borderRadius: "999px", fontFamily: "Nunito, sans-serif", fontWeight: 800, fontSize: "1.05rem", cursor: "pointer",
    border: `2.5px solid ${th.accent}`, background: primary ? th.accent : "transparent", color: primary ? "#fff" : th.text,
    boxShadow: primary ? `0 6px 20px ${th.accent}55` : "none",
  });

  return (
    <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: "14px", fontFamily: "Nunito, sans-serif", color: th.text, textAlign: "center", position: "relative", overflow: "hidden" }}>
      <CharacterBackdrop character={character || "BOLT"} />
      {score >= 80 && (
        <div className="confetti" aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 0 }}>
          {Array.from({ length: 18 }).map((_, i) => (
            <i key={i} style={{ position: "absolute", top: 0, left: `${(i * 37) % 100}%`, width: i % 3 ? 9 : 13, height: i % 3 ? 14 : 9, borderRadius: i % 2 ? 2 : 7, background: CONFETTI[i % CONFETTI.length], animation: `confettiFall ${3.2 + (i % 5) * 0.5}s linear ${(i % 7) * 0.35}s infinite` }} />
          ))}
        </div>
      )}

      <div className="sres">
        <div className="sres-left">
          {char && <img src={char.image} alt="" style={{ width: "clamp(84px, 15dvh, 150px)", height: "clamp(84px, 15dvh, 150px)", objectFit: "contain", animation: "bob 1.6s ease-in-out infinite" }} />}
          <p style={{ fontSize: "1.5rem", fontWeight: 900, margin: 0 }}>{s.tiers[tier]}</p>

          <div style={{ position: "relative", width: "clamp(150px, 26dvh, 200px)", aspectRatio: "1" }} role="img" aria-label={`${s.title}: ${score}%`}>
            <svg viewBox="0 0 180 180" style={{ width: "100%", height: "100%", transform: "rotate(-90deg)" }}>
              <circle cx="90" cy="90" r={R} fill="none" stroke={`${th.accent}26`} strokeWidth="14" />
              <circle cx="90" cy="90" r={R} fill="none" stroke={ringColor} strokeWidth="14" strokeLinecap="round"
                strokeDasharray={CIRC} strokeDashoffset={offset} style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(0.22, 1, 0.36, 1)", filter: `drop-shadow(0 0 8px ${ringColor}88)` }} />
            </svg>
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "clamp(2.4rem, 7dvh, 3.2rem)", fontWeight: 900 }}>
              {score}<span style={{ fontSize: "0.5em", marginLeft: 2 }}>%</span>
            </div>
          </div>

          <div aria-hidden="true" style={{ display: "flex", gap: "6px", fontSize: "1.9rem" }}>
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} style={{ filter: i < stars ? "none" : "grayscale(1) opacity(0.3)", animation: i < stars ? `starPop 0.5s ease ${0.5 + i * 0.12}s both` : "none" }}>⭐</span>
            ))}
          </div>
        </div>

        <div className="sres-right">
          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", justifyContent: "center" }}>
            {words.map((w, i) => {
              const color = C[w.status] || C.extra;
              const tappable = w.status === "practise" || w.status === "missed";
              const pic = pictureFor(w.word);
              return (
                <button key={i} disabled={!tappable} onClick={() => onPractise(w.word)} title={s[w.status]} aria-label={`${w.word}: ${s[w.status]}`}
                  style={{
                    position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px",
                    minWidth: "92px", padding: "12px 14px 10px", borderRadius: "26px", fontFamily: "Nunito, sans-serif",
                    border: `2.5px solid ${color}`, background: `${color}${tappable ? "26" : "18"}`, color,
                    cursor: tappable ? "pointer" : "default", animation: `chipIn 0.45s ease ${0.15 * i}s both`,
                    boxShadow: tappable ? `0 0 18px ${color}55` : "none",
                  }}>
                  {pic && <span style={{ background: "#fff", borderRadius: "14px", padding: "4px", display: "flex" }}><img src={`/pictograms/${pic}.png`} alt="" style={{ width: "clamp(46px, 8dvh, 64px)", height: "clamp(46px, 8dvh, 64px)", objectFit: "contain" }} /></span>}
                  <span style={{ fontSize: "1.55rem", fontWeight: 900, lineHeight: 1.1 }}>{w.word}</span>
                  <span aria-hidden="true" style={{ position: "absolute", top: -10, right: -8, width: 26, height: 26, borderRadius: "50%", background: color, color: darkMode ? "#1a1512" : "#fff", fontWeight: 800, fontSize: "0.95rem", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 6px rgba(0,0,0,0.3)" }}>{ICON[w.status] || "·"}</span>
                </button>
              );
            })}
          </div>

          <p style={{ color: th.sub, fontWeight: 800, fontSize: "1rem", margin: "2px 0 0" }}>
            {needsWork ? `👆 ${s.tap}` : `🎉 ${s.all}`}
          </p>

          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center", marginTop: "4px" }}>
            <button style={pill(true)} onClick={onRetry}>🔁 {s.again}</button>
            <button style={pill(false)} onClick={onNext}>➡️ {s.next}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
