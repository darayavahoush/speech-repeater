import InstructionToggle from "./InstructionToggle";
import { useState, useEffect } from "react";
import { CHARACTERS } from "../assets/characters";
import { LANGUAGES, t } from "../utils/i18n";
import { getTheme } from "../utils/themes";
import { API_BASE } from "../utils/config";
import "../sidebar.css";
import { authFetch } from "../utils/api";

const BACKEND_URL = API_BASE;

function Icon({ size = 17, children }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}

const LANG_NATIVE = { english: "English", hindi: "हिन्दी", kannada: "ಕನ್ನಡ" };

export default function Sidebar({ character, language, currentScreen, onSwitchCharacter, onSwitchLanguage, englishUi, onInstructionsChange, onHome, onShowTutorial, darkMode, onToggleDarkMode, childId, onOpenProgress, onOpenSettings, onOpenPaywall, onLogout }) {
  const [open, setOpen] = useState(false);
  const [streak, setStreak] = useState(0);
  const th = getTheme(character, darkMode);

  useEffect(() => {
    if (!childId) return;
    authFetch(`${BACKEND_URL}/progress/${childId}?days=7`, childId)
      .then((res) => res.json())
      .then((data) => { if (data.success) setStreak(data.streak); })
      .catch(() => {});
  }, [childId, currentScreen]);

  if (currentScreen === "language_select") return null;
  const go = (fn) => { setOpen(false); if (fn) fn(); };

  return (
    <>
      {open && (
        <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.25)", zIndex: 98, backdropFilter: "blur(2px)" }} />
      )}

      <aside
        className={`sb-panel${open ? " open" : ""}`}
        aria-hidden={!open}
        aria-label={t(language, "menuTitle")}
        style={{
          "--sb-bg": darkMode ? "rgba(24,19,16,0.98)" : "rgba(255,255,255,0.98)",
          "--sb-text": th.text, "--sb-sub": th.sub, "--sb-card": th.card, "--sb-accent": th.accent, "--sb-ink": th.ink,
          "--sb-line": `${th.accent}38`,
          "--sb-danger": darkMode ? "#FF9C93" : "#B3261E",
          "--sb-danger-bg": darkMode ? "rgba(255,120,110,0.08)" : "rgba(179,38,30,0.05)",
          "--sb-danger-line": darkMode ? "rgba(255,120,110,0.35)" : "rgba(179,38,30,0.3)",
        }}
      >
        <div className="sb-head">
          <h2 className="sb-title">{t(language, "menuTitle")}</h2>
          <button className="sb-close" onClick={() => setOpen(false)} aria-label="Close">✕</button>
        </div>

        <div className="sb-scroll">
          <button className="sb-row" onClick={() => go(onHome)}>
            <span className="sb-ico"><Icon><path d="M3 9.5L12 3l9 6.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V9.5z" /></Icon></span>
            <span className="sb-lbl">{t(language, "home")}</span>
          </button>
          <button className="sb-row" onClick={() => go(onShowTutorial)}>
            <span className="sb-ico"><Icon><circle cx="12" cy="12" r="9" /><path d="M9.3 9a2.7 2.7 0 0 1 5.2.9c0 1.8-2.6 2.2-2.6 4" /><line x1="12" y1="17" x2="12" y2="17.01" /></Icon></span>
            <span className="sb-lbl">{t(language, "howItWorks")}</span>
          </button>

          {(onOpenProgress || onOpenSettings) && (
            <>
              {onOpenProgress && (
                <button className="sb-row" onClick={() => go(onOpenProgress)}>
                  <span className="sb-ico"><Icon><line x1="6" y1="20" x2="6" y2="12" /><line x1="12" y1="20" x2="12" y2="6" /><line x1="18" y1="20" x2="18" y2="14" /></Icon></span>
                  <span className="sb-lbl">{t(language, "progress")}</span>
                </button>
              )}
              {onOpenSettings && (
                <button className="sb-row" onClick={() => go(onOpenSettings)}>
                  <span className="sb-ico"><Icon><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></Icon></span>
                  <span className="sb-lbl">{t(language, "settings")}</span>
                </button>
              )}
            </>
          )}

          {onOpenPaywall && (
            <button className="sb-row accent" onClick={() => go(onOpenPaywall)}>
              <span className="sb-ico"><Icon><rect x="1" y="4" width="22" height="16" rx="2" ry="2" /><line x1="1" y1="10" x2="23" y2="10" /></Icon></span>
              <span className="sb-lbl">{t(language, "plans")}</span>
            </button>
          )}

          <p className="sb-label"><span>{t(language, "characterLabel")}</span><b>{CHARACTERS[character]?.name}</b></p>
          <div className="sb-chars" role="group" aria-label={t(language, "characterLabel")}>
            {Object.values(CHARACTERS).map((c) => (
              <button key={c.id} className="sb-char" aria-pressed={c.id === character} aria-label={c.name} title={c.name} onClick={() => go(() => onSwitchCharacter(c.id))}>
                <img src={c.image} alt="" />
              </button>
            ))}
          </div>

          <p className="sb-label"><span>{t(language, "languageLabel")}</span></p>
          <div className="sb-seg" role="group" aria-label={t(language, "languageLabel")}>
            {LANGUAGES.map((lang) => (
              <button key={lang.code} aria-pressed={lang.code === language} onClick={() => go(() => onSwitchLanguage(lang.code))}>
                {LANG_NATIVE[lang.code]}
              </button>
            ))}
          </div>
          <div style={{ marginTop: "8px" }}>
            <InstructionToggle language={language} english={englishUi} onChange={onInstructionsChange} color={th.text} />
          </div>
        </div>

        <div className="sb-foot">
          <button className="sb-dark" role="switch" aria-checked={!!darkMode} onClick={onToggleDarkMode}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", minWidth: 0 }}>
              <span className="sb-ico">
                {darkMode
                  ? <Icon size={16}><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></Icon>
                  : <Icon size={16}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" /></Icon>}
              </span>
              <span>{t(language, darkMode ? "darkMode" : "lightMode")}</span>
            </span>
            <span className="sb-switch" aria-hidden="true"><i /></span>
          </button>
          {onLogout && (
            <button className="sb-out" onClick={() => { setOpen(false); onLogout(); }}>
              <Icon size={16}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></Icon>
              {t(language, "logout")}
            </button>
          )}
        </div>
      </aside>

      <button onClick={() => setOpen(!open)} style={{
        position: "fixed", right: open ? "min(296px, 92vw)" : "0px", top: "50%",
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
            fontFamily: "Nunito, sans-serif", fontWeight: 700, fontSize: "0.85rem",
            color: "#fff",
          }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg> {streak}
        </button>
      )}
    </>
  );
}
