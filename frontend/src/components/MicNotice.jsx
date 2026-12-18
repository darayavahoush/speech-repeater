import { t } from "../utils/i18n";

const KEY = { denied: "micDenied", none: "micNone", busy: "micBusy", unsupported: "micUnsupported", failed: "micFailed" };

// Plain-words message when the microphone can't start. Announced to screen readers.
// The mic button next to it stays the way to try again.
export default function MicNotice({ error, language, color = "#3A2E2C", background = "rgba(255,255,255,0.85)", border = "#E8825A" }) {
  if (!error) return null;
  return (
    <p role="alert" className="mic-notice" style={{ color, background, borderColor: border }}>
      {t(language, KEY[error] || "micFailed")}
    </p>
  );
}
