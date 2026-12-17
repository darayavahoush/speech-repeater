import { t } from "../utils/i18n";
import { useState } from "react";

const STEPS = [
  {
    emoji: "🗣️",
    title: "tut1t",
    text: "tut1",
  },
  {
    emoji: "🤖",
    title: "tut2t",
    text: "tut2",
  },
  {
    emoji: "👂",
    title: "tut3t",
    text: "tut3",
  },
  {
    emoji: "👄",
    title: "tut4t",
    text: "tut4",
  },
  {
    emoji: "🎤",
    title: "tut5t",
    text: "tut5",
  },
  {
    emoji: "⭐",
    title: "tut6t",
    text: "tut6",
  },
  {
    emoji: "💪",
    title: "tut7t",
    text: "tut7",
  },
];

export default function Tutorial({ onClose, onSkip, darkMode, language = "english" }) {
  const [step, setStep] = useState(0);
  const isLast = step === STEPS.length - 1;
  const current = STEPS[step];

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 200,
      background: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)",
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: "20px",
    }}>
      <div style={{
        width: "100%", maxWidth: "380px",
        background: darkMode ? "#241D19" : "#fff", borderRadius: "24px",
        padding: "32px 28px 24px 28px",
        boxShadow: "0 12px 48px rgba(0,0,0,0.25)",
        position: "relative",
      }}>
        <button
          onClick={onSkip || onClose}
          aria-label={t(language, "closeTutorial")}
          style={{
            position: "absolute", top: "16px", right: "16px",
            background: "rgba(0,0,0,0.06)", border: "none", borderRadius: "50%",
            width: "30px", height: "30px", cursor: "pointer", fontSize: "0.9rem",
            color: "#888",
          }}
        >
          ✕
        </button>

        <div style={{ textAlign: "center", marginBottom: "8px" }}>
          <div style={{ fontSize: "3.2rem", marginBottom: "12px" }}>{current.emoji}</div>
          <h2 style={{ fontFamily: "Nunito, sans-serif", fontSize: "1.3rem", fontWeight: 900, color: darkMode ? "#F0DCCF" : "#2C2C2A", margin: "0 0 10px 0" }}>
            {t(language, current.title)}
          </h2>
          <p style={{ fontFamily: "Nunito, sans-serif", fontSize: "0.9rem", color: darkMode ? "#C4A896" : "#666", lineHeight: 1.6, margin: 0 }}>
            {t(language, current.text)}
          </p>
        </div>

        <div style={{ display: "flex", justifyContent: "center", gap: "6px", margin: "22px 0" }}>
          {STEPS.map((_, i) => (
            <div key={i} style={{
              width: i === step ? "20px" : "7px", height: "7px", borderRadius: "4px",
              background: i === step ? "#E8825A" : "rgba(0,0,0,0.12)",
              transition: "all 0.3s",
            }} />
          ))}
        </div>

        <div style={{ display: "flex", gap: "10px" }}>
          {step > 0 && (
            <button
              onClick={() => setStep((s) => s - 1)}
              style={{
                flex: 1, padding: "14px", background: "transparent",
                border: "1.5px solid rgba(0,0,0,0.1)", borderRadius: "14px",
                fontFamily: "Nunito, sans-serif", fontWeight: 700, fontSize: "0.9rem",
                color: "#888", cursor: "pointer",
              }}
            >
              {t(language, "back")}
            </button>
          )}
          <button
            onClick={() => (isLast ? onClose() : setStep((s) => s + 1))}
            style={{
              flex: 2, padding: "14px", background: "#E8825A", color: "#fff",
              border: "none", borderRadius: "14px", fontFamily: "Nunito, sans-serif",
              fontWeight: 900, fontSize: "0.9rem", cursor: "pointer",
            }}
          >
            {t(language, isLast ? "letsStart" : "next")}
          </button>
        </div>

        {!isLast && (
          <button
            onClick={onSkip || onClose}
            style={{
              display: "block", margin: "14px auto 0 auto", background: "none",
              border: "none", color: "#aaa", fontSize: "0.84rem",
              fontFamily: "Nunito, sans-serif", cursor: "pointer", textDecoration: "underline",
            }}
          >
            {t(language, "skipTutorial")}
          </button>
        )}
      </div>
    </div>
  );
}
