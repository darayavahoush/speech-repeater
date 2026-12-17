import { LANGUAGES } from "../utils/i18n";

export default function InstructionToggle({ language, english, onChange, color = "inherit" }) {
  const own = LANGUAGES.find(l => l.code === language);
  if (!own || language === "english") return null;
  const options = [[false, own.native], [true, "English"]];
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", color, fontFamily: "Nunito, sans-serif" }}>
      <span style={{ fontWeight: 800, fontSize: "0.9rem" }}>Instructions / {language === "hindi" ? "निर्देश" : "ಸೂಚನೆಗಳು"}</span>
      <div style={{ display: "flex", gap: "8px" }}>
        {options.map(([value, label]) => (
          <button key={label} type="button" aria-pressed={english === value} onClick={() => onChange(value)}
            style={{ padding: "8px 18px", borderRadius: "999px", cursor: "pointer", fontWeight: 800, fontSize: "0.95rem",
              border: "2px solid #E8825A", background: english === value ? "#E8825A" : "transparent",
              color: english === value ? "#fff" : "inherit" }}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
