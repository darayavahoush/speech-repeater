import { useState, useEffect } from "react";
import { CHARACTERS } from "../assets/characters";
import { t, uiLang } from "../utils/i18n";
import CharacterBackdrop from "./CharacterBackdrop";
import { getTheme } from "../utils/themes";
import { API_BASE } from "../utils/config";

export default function CharacterSelect({ onSelect, language = "english", darkMode }) {
  const [selected, setSelected] = useState(null);
  const [previewing, setPreviewing] = useState(null);

  const theme = getTheme(selected, darkMode);
  useEffect(() => { document.body.style.background = theme.bgGradient; document.body.style.transition = "background 0.5s ease"; }, [theme.bgGradient]);

  const handlePreview = async (charId) => {
    setPreviewing(charId);
    try {
      const res = await fetch(`${API_BASE}/speak/intro/${charId}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.play();
      audio.onended = () => setPreviewing(null);
    } catch {
      setPreviewing(null);
    }
  };

  const tagKey = uiLang(language) === "hindi" ? "tagline_hindi" : uiLang(language) === "kannada" ? "tagline_kannada" : "tagline";

  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", padding: "16px 14px 0", position: "relative" }}>
      <CharacterBackdrop character={selected} />
      <div className="screen-l" style={{ width: "100%", position: "relative", zIndex: 1, flex: 1, display: "flex", flexDirection: "column" }}>
        <div style={{ textAlign: "center", marginBottom: "4px" }}>
          <h1 style={{ fontFamily: "Nunito, sans-serif", fontSize: "1.9rem", fontWeight: 900, color: theme.text, margin: 0, transition: "color 0.5s ease" }}>
            {t(language, "chooseCharacter")}
          </h1>
          <p style={{ color: theme.sub, fontSize: "0.95rem", fontWeight: 700, margin: "4px 0 0", minHeight: "1.4em", transition: "color 0.5s ease" }}>
            {selected ? `${CHARACTERS[selected][tagKey] || CHARACTERS[selected].tagline} ✨` : t(language, "chooseCharacterSub")}
          </p>
        </div>

        <div className="char-stage">
          {Object.values(CHARACTERS).map((char, i) => {
            const isSelected = selected === char.id;
            const isPreviewing = previewing === char.id;
            const ct = getTheme(char.id, darkMode);
            const dimmed = selected && !isSelected;
            return (
              <div key={char.id} className="char-slot" style={{ opacity: dimmed ? 0.6 : 1 }}>
                <button
                  type="button"
                  id={i === 0 ? "hint-character-card" : undefined}
                  aria-pressed={isSelected}
                  aria-label={char.name}
                  onClick={() => setSelected(char.id)}
                  className="char-orb"
                  style={{
                    background: `radial-gradient(circle at 50% 42%, ${ct.accent}${isSelected ? "55" : "30"} 0%, ${ct.accent}${isSelected ? "22" : "10"} 62%, transparent 72%)`,
                    boxShadow: isSelected ? `0 0 0 4px ${ct.accent}, 0 10px 34px ${ct.accent}66` : "none",
                    transform: isSelected ? "scale(1.06)" : "scale(1)",
                  }}>
                  <img src={char.image} alt="" draggable={false} style={{
                    width: "84%", height: "84%", objectFit: "contain",
                    animation: isSelected ? "charBounce 1.6s ease-in-out infinite" : "none",
                    transition: "filter 0.3s ease",
                    filter: dimmed ? "grayscale(25%)" : "none",
                  }} />
                  {isSelected && (
                    <span className="char-tick" style={{ background: ct.accent }}>
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2 7l4 4 6-6" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </span>
                  )}
                </button>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "2px" }}>
                  <span style={{ fontFamily: "Nunito, sans-serif", fontSize: "1.15rem", fontWeight: 800, letterSpacing: "0.04em", color: isSelected ? ct.accent : theme.text, transition: "color 0.3s" }}>
                    {char.name}
                  </span>
                  <button
                    type="button"
                    aria-label={`${t(language, "hearVoice").replace("🔊", "").trim()} ${char.name}`}
                    onClick={() => handlePreview(char.id)}
                    style={{
                      width: "34px", height: "34px", borderRadius: "50%", flex: "0 0 auto",
                      background: isPreviewing ? ct.accent : `${ct.accent}22`,
                      border: `1.5px solid ${ct.accent}`, color: isPreviewing ? "#fff" : ct.accent,
                      fontSize: "1rem", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                      transition: "all 0.2s", padding: 0,
                    }}>🔊</button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="char-cta">
          <button
            onClick={() => selected && onSelect(selected)}
            disabled={!selected}
            style={{
              width: "100%", padding: "16px",
              background: selected ? theme.accent : (darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.1)"),
              color: selected ? "#fff" : (darkMode ? "#bbb" : "#888"),
              border: "none", borderRadius: "999px",
              fontFamily: "Nunito, sans-serif", fontSize: "1.1rem", fontWeight: 800,
              cursor: selected ? "pointer" : "not-allowed", transition: "all 0.4s ease",
              boxShadow: selected ? `0 6px 24px ${theme.accent}66` : "none",
            }}>
            {selected ? t(language, "letsGo", CHARACTERS[selected]?.name) : t(language, "pickCharacter")}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes charBounce { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-8px) } }
      `}</style>
    </div>
  );
}
