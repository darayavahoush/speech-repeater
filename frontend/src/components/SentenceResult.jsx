import { uiLang } from "../utils/i18n";
import { getTheme } from "../utils/themes";

const TEXT = {
  english: { title: "Your sentence", tap: "Tap an orange or red word to practise it", good: "Said well", practise: "Practise", missed: "Missed", extra: "Extra word", again: "Try again", next: "New sentence" },
  hindi: { title: "आपका वाक्य", tap: "अभ्यास के लिए नारंगी या लाल शब्द दबाएँ", good: "अच्छा बोला", practise: "अभ्यास करें", missed: "छूट गया", extra: "अतिरिक्त शब्द", again: "फिर कोशिश करें", next: "नया वाक्य" },
  kannada: { title: "ನಿಮ್ಮ ವಾಕ್ಯ", tap: "ಅಭ್ಯಾಸಕ್ಕೆ ಕಿತ್ತಳೆ ಅಥವಾ ಕೆಂಪು ಪದ ಒತ್ತಿ", good: "ಚೆನ್ನಾಗಿ ಹೇಳಿದಿರಿ", practise: "ಅಭ್ಯಾಸ ಮಾಡಿ", missed: "ಬಿಟ್ಟುಹೋಗಿದೆ", extra: "ಹೆಚ್ಚುವರಿ ಪದ", again: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ", next: "ಹೊಸ ವಾಕ್ಯ" },
};
const COLORS = { good: "#2F8F5B", practise: "#C9731C", missed: "#C94444", extra: "#777" };

export default function SentenceResult({ result, character, language, darkMode, onPractise, onRetry, onNext }) {
  const s = TEXT[uiLang(language)] || TEXT.english;
  const th = getTheme(character, darkMode);
  const button = { padding: "12px 24px", borderRadius: "999px", border: `2px solid ${th.accent}`, background: th.card, color: th.text, fontWeight: 800, fontSize: "1rem", cursor: "pointer" };
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "20px", padding: "24px 20px", fontFamily: "Nunito, sans-serif", color: th.text, textAlign: "center" }}>
      <h2 style={{ fontSize: "1.3rem", fontWeight: 900 }}>{s.title}</h2>
      <p style={{ fontSize: "3rem", fontWeight: 900 }}>{result.composite_score}%</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", justifyContent: "center", maxWidth: "640px" }}>
        {result.sentence_words.map((w, i) => (
          <button key={i} disabled={w.status === "good" || w.status === "extra"} onClick={() => onPractise(w.word)}
            style={{ ...button, borderColor: COLORS[w.status], color: COLORS[w.status], cursor: w.status === "good" || w.status === "extra" ? "default" : "pointer" }}>
            <span style={{ display: "block", fontSize: "1.6rem" }}>{w.word}</span>
            <span style={{ fontSize: "0.85rem" }}>{s[w.status]}</span>
          </button>
        ))}
      </div>
      <p style={{ color: th.sub, fontWeight: 700 }}>{s.tap}</p>
      <div style={{ display: "flex", gap: "12px" }}>
        <button style={button} onClick={onRetry}>{s.again}</button>
        <button style={button} onClick={onNext}>{s.next}</button>
      </div>
    </div>
  );
}
