import { useCalm, setCalm } from "../utils/calm";
import { t, useShownLanguage } from "../utils/i18n";

// Sits next to the text-size button. Pressed = all motion is off.
export default function CalmButton() {
  const calm = useCalm();
  const lang = useShownLanguage();
  return (
    <button
      className="calm-btn"
      aria-pressed={calm}
      aria-label={t(lang, calm ? "calmOn" : "calmOff")}
      title={t(lang, calm ? "calmTitleOn" : "calmTitleOff")}
      onClick={() => setCalm(!calm)}
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14" />
        <path d="M5 19c3-5 6-8 10-10" />
      </svg>
      <span className="calm-btn-tag" aria-hidden="true">{t(lang, calm ? "calmTagOn" : "calmTag")}</span>
    </button>
  );
}
