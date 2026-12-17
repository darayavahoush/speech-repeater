import InstructionToggle from "./InstructionToggle";
import { useState, useEffect } from "react";
import { CHARACTERS } from "../assets/characters";
import { LANGUAGES, t } from "../utils/i18n";
import { getTheme } from "../utils/themes";
import { API_BASE } from "../utils/config";

const BACKEND_URL = API_BASE;

const THEMES = {
  BOLT:  { bg: "#EEF4FB", accent: "#5B9BD5", card: "#DDEAF7", text: "#1A3A5C", sub: "#4A7AA5" },
  ZARA:  { bg: "#F5EEFB", accent: "#B57ED5", card: "#EDD8F7", text: "#3A1A5C", sub: "#7A4AA5" },
  NOVA:  { bg: "#EEF7EF", accent: "#6BBF7A", card: "#D5EDDA", text: "#1A3A1C", sub: "#3A7A4A" },
  BEEP:  { bg: "#FDF6E8", accent: "#E8B84B", card: "#FAE8B8", text: "#3A2A00", sub: "#7A5A10" },
  ECHO:  { bg: "#FBF0EC", accent: "#E87B5A", card: "#F5D5C8", text: "#3A1200", sub: "#8A3A20" },
  MIRA:  { bg: "#EAF7F7", accent: "#4ABFBF", card: "#C8EAEA", text: "#003A3A", sub: "#1A6A6A" },
};

const LANG_NATIVE = { english: "English", hindi: "हिन्दी", kannada: "ಕನ್ನಡ" };

export default function Sidebar({ character, language, currentScreen, onSwitchCharacter, onSwitchLanguage, englishUi, onInstructionsChange, onHome, onShowTutorial, darkMode, onToggleDarkMode, childId, onOpenProgress, onOpenSettings, onOpenPaywall, onLogout }) {
  const [open, setOpen] = useState(false);
  const [streak, setStreak] = useState(0);
  const th = getTheme(character, darkMode);

  useEffect(() => {
    if (!childId) return;
    fetch(`${BACKEND_URL}/progress/${childId}?days=7`)
      .then((res) => res.json())
      .then((data) => { if (data.success) setStreak(data.streak); })
      .catch(() => {});
  }, [childId, currentScreen]);

  if (currentScreen === "language_select") return null;

  return (
    <>
      {open && (
        <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.15)", zIndex: 98, backdropFilter: "blur(2px)" }} />
      )}

      <div style={{
        position: "fixed", top: 0, right: 0, bottom: 0, zIndex: 99,
        width: open ? "260px" : "0px",
        transition: "width 0.3s cubic-bezier(0.4,0,0.2,1)",
        overflow: "hidden",
      }}>
        <div style={{
          width: "260px", height: "100%",
          background: darkMode ? "rgba(20,16,14,0.97)" : "rgba(255,255,255,0.97)", backdropFilter: "blur(20px)",
          boxShadow: "-4px 0 24px rgba(0,0,0,0.1)",
          display: "flex", flexDirection: "column",
          padding: "24px 16px", overflowY: "auto",
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
            <p style={{ fontFamily: "Nunito, sans-serif", fontWeight: 900, fontSize: "1rem", color: th.text, margin: 0 }}>{t(language, "settings")}</p>
            <button onClick={() => setOpen(false)} style={{ background: th.card, border: "none", borderRadius: "50%", width: "32px", height: "32px", cursor: "pointer", fontSize: "1rem", color: th.sub }}>✕</button>
          </div>

          <button onClick={() => { onHome(); setOpen(false); }} style={{
            display: "flex", alignItems: "center", gap: "12px",
            background: th.card, border: `1.5px solid ${th.accent}33`,
            borderRadius: "14px", padding: "12px 16px", cursor: "pointer",
            marginBottom: "10px", width: "100%",
          }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: th.text, flexShrink: 0 }}><path d="M3 9.5L12 3l9 6.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V9.5z"/></svg>
            <span style={{ fontFamily: "Nunito, sans-serif", fontWeight: 800, fontSize: "0.9rem", color: th.text }}>{t(language, "home")}</span>
          </button>

          <button onClick={() => { onShowTutorial(); setOpen(false); }} style={{
            display: "flex", alignItems: "center", gap: "12px",
            background: "transparent", border: `1.5px solid ${th.accent}33`,
            borderRadius: "14px", padding: "12px 16px", cursor: "pointer",
            marginBottom: "20px", width: "100%",
          }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: th.text, flexShrink: 0 }}><circle cx="12" cy="12" r="9"/><path d="M9.3 9a2.7 2.7 0 0 1 5.2.9c0 1.8-2.6 2.2-2.6 4"/><line x1="12" y1="17" x2="12" y2="17.01"/></svg>
            <span style={{ fontFamily: "Nunito, sans-serif", fontWeight: 800, fontSize: "0.9rem", color: th.text }}>{t(language, "howItWorks")}</span>
          </button>

          {onOpenPaywall && (
            <button onClick={() => { onOpenPaywall(); setOpen(false); }} style={{
              display: "flex", alignItems: "center", gap: "12px",
              background: "transparent", border: `1.5px solid ${th.accent}33`,
              borderRadius: "14px", padding: "12px 16px", cursor: "pointer",
              marginBottom: "20px", width: "100%",
            }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: th.text, flexShrink: 0 }}><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
              <span style={{ fontFamily: "Nunito, sans-serif", fontWeight: 800, fontSize: "0.9rem", color: th.text }}>{t(language, "plans")}</span>
            </button>
          )}

          {(onOpenProgress || onOpenSettings || onLogout) && (
            <div style={{ display: "flex", gap: "8px", marginBottom: "20px" }}>
              {onOpenProgress && (
                <button onClick={() => { onOpenProgress(); setOpen(false); }} title={t(language, "progress")} style={{
                  flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "4px",
                  background: "transparent", border: `1.5px solid ${th.accent}33`,
                  borderRadius: "12px", padding: "10px 6px", cursor: "pointer",
                }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: th.text }}><line x1="6" y1="20" x2="6" y2="12"/><line x1="12" y1="20" x2="12" y2="6"/><line x1="18" y1="20" x2="18" y2="14"/></svg>
                  <span style={{ fontFamily: "Nunito, sans-serif", fontWeight: 700, fontSize: "0.78rem", color: th.text }}>{t(language, "progress")}</span>
                </button>
              )}
              {onOpenSettings && (
                <button onClick={() => { onOpenSettings(); setOpen(false); }} title={t(language, "settings")} style={{
                  flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "4px",
                  background: "transparent", border: `1.5px solid ${th.accent}33`,
                  borderRadius: "12px", padding: "10px 6px", cursor: "pointer",
                }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: th.text }}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                  <span style={{ fontFamily: "Nunito, sans-serif", fontWeight: 700, fontSize: "0.78rem", color: th.text }}>{t(language, "settings")}</span>
                </button>
              )}
              {onLogout && (
                <button onClick={() => { setOpen(false); onLogout(); }} title={t(language, "logout")} style={{
                  flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "4px",
                  background: "transparent", border: `1.5px solid ${th.accent}33`,
                  borderRadius: "12px", padding: "10px 6px", cursor: "pointer",
                }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: th.text }}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                  <span style={{ fontFamily: "Nunito, sans-serif", fontWeight: 700, fontSize: "0.78rem", color: th.text }}>{t(language, "logout")}</span>
                </button>
              )}
            </div>
          )}

          <button onClick={onToggleDarkMode} style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            background: "transparent", border: `1.5px solid ${th.accent}33`,
            borderRadius: "14px", padding: "12px 16px", cursor: "pointer",
            marginBottom: "20px", width: "100%",
          }}>
            <span style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              {darkMode ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: th.text, flexShrink: 0 }}><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: th.text, flexShrink: 0 }}><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>
              )}
              <span style={{ fontFamily: "Nunito, sans-serif", fontWeight: 800, fontSize: "0.9rem", color: th.text }}>
                {t(language, darkMode ? "darkMode" : "lightMode")}
              </span>
            </span>
            <span style={{
              width: "38px", height: "22px", borderRadius: "11px",
              background: darkMode ? th.accent : "rgba(0,0,0,0.15)",
              position: "relative", transition: "background 0.25s",
            }}>
              <span style={{
                position: "absolute", top: "2px",
                left: darkMode ? "18px" : "2px",
                width: "18px", height: "18px", borderRadius: "50%",
                background: "#fff", transition: "left 0.25s",
                boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
              }} />
            </span>
          </button>

          <p style={{ fontFamily: "Nunito, sans-serif", fontWeight: 800, fontSize: "0.84rem", color: th.sub, letterSpacing: "0.1em", textTransform: "uppercase", margin: "0 0 10px 0" }}>{t(language, "characterLabel")}</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px", marginBottom: "24px" }}>
            {Object.values(CHARACTERS).map(c => (
              <button key={c.id} onClick={() => { onSwitchCharacter(c.id); setOpen(false); }} style={{
                display: "flex", flexDirection: "column", alignItems: "center", gap: "4px",
                background: c.id === character ? getTheme(c.id, darkMode).card : "transparent",
                border: `1.5px solid ${c.id === character ? getTheme(c.id, darkMode).accent : "rgba(0,0,0,0.08)"}`,
                borderRadius: "12px", padding: "8px 4px", cursor: "pointer", transition: "all 0.2s",
              }}>
                <img src={c.image} alt={c.name} style={{ width: "36px", height: "36px", objectFit: "contain" }} />
                <span style={{ fontSize: "0.78rem", fontWeight: 700, color: getTheme(c.id, darkMode).text, fontFamily: "Nunito, sans-serif" }}>{c.name}</span>
              </button>
            ))}
          </div>

          <p style={{ fontFamily: "Nunito, sans-serif", fontWeight: 800, fontSize: "0.84rem", color: th.sub, letterSpacing: "0.1em", textTransform: "uppercase", margin: "0 0 10px 0" }}>{t(language, "languageLabel")}</p>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {LANGUAGES.map(lang => (
              <button key={lang.code} onClick={() => { onSwitchLanguage(lang.code); setOpen(false); }} style={{
                display: "flex", alignItems: "center", gap: "12px",
                background: lang.code === language ? th.card : "transparent",
                border: `1.5px solid ${lang.code === language ? th.accent : "rgba(0,0,0,0.08)"}`,
                borderRadius: "12px", padding: "10px 12px", cursor: "pointer", transition: "all 0.2s",
              }}>
                <span style={{ fontSize: "1.2rem" }}>{lang.flag}</span>
                <span style={{ fontFamily: "Nunito, sans-serif", fontWeight: 700, fontSize: "0.85rem", color: th.text }}>{LANG_NATIVE[lang.code]}</span>
                {lang.code === language && (
                  <div style={{ marginLeft: "auto", width: "18px", height: "18px", borderRadius: "50%", background: th.accent, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <svg width="9" height="9" viewBox="0 0 14 14" fill="none">
                      <path d="M2 7l4 4 6-6" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                )}
              </button>
            ))}
          </div>
          <div style={{ marginTop: "12px" }}>
            <InstructionToggle language={language} english={englishUi} onChange={onInstructionsChange} color={th.text} />
          </div>
        </div>
      </div>

      <button onClick={() => setOpen(!open)} style={{
        position: "fixed", right: open ? "260px" : "0px", top: "50%",
        transform: "translateY(-50%)",
        background: th.accent, border: "none",
        borderRadius: "12px 0 0 12px",
        width: "28px", height: "56px",
        cursor: "pointer", zIndex: 100,
        display: "flex", alignItems: "center", justifyContent: "center",
        boxShadow: "-2px 0 12px rgba(0,0,0,0.1)",
        transition: "right 0.3s cubic-bezier(0.4,0,0.2,1)",
        color: "#fff", fontSize: "1.1rem",
      }}>
        {open ? "›" : "‹"}
      </button>

      {!open && streak > 0 && onOpenProgress && (
        <button
          onClick={onOpenProgress}
          title={t(language, "viewProgress")}
          style={{
            position: "fixed", right: "8px", top: "calc(50% - 90px)",
            background: th.accent, border: "none", borderRadius: "20px",
            padding: "6px 12px", cursor: "pointer", zIndex: 100,
            display: "flex", alignItems: "center", gap: "4px",
            boxShadow: `0 2px 10px ${th.accent}55`,
            fontFamily: "Nunito, sans-serif", fontWeight: 900, fontSize: "0.85rem",
            color: "#fff",
          }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg> {streak}
        </button>
      )}
    </>
  );
}
