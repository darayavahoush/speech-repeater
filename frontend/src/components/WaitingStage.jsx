import { useEffect, useState } from "react";
import { uiLang } from "../utils/i18n";

// Classic "lilac chaser" illusion: stare at the middle and a green dot seems to run
// around the ring while the pink dots vanish. Keeps a child busy while we analyse.
const CAPTIONS = {
  english: (n) => [`Look at ${n} in the middle 👀`, "Do you see a green dot running around? 🟢", "Keep looking... the pink dots will vanish! ✨"],
  hindi: (n) => [`बीच में ${n} को देखो 👀`, "क्या तुम्हें एक हरा बिंदु दौड़ता दिख रहा है? 🟢", "देखते रहो... गुलाबी बिंदु गायब हो जाएँगे! ✨"],
  kannada: () => ["ಮಧ್ಯದಲ್ಲಿರುವ ಸ್ನೇಹಿತನನ್ನು ನೋಡಿ 👀", "ಹಸಿರು ಚುಕ್ಕೆ ಓಡುತ್ತಿರುವುದು ಕಾಣಿಸುತ್ತಿದೆಯೇ? 🟢", "ನೋಡುತ್ತಿರಿ... ಗುಲಾಬಿ ಚುಕ್ಕೆಗಳು ಮಾಯವಾಗುತ್ತವೆ! ✨"],
};

export default function WaitingStage({ character, language, color, subColor, status }) {
  const [i, setI] = useState(0);
  const lines = (CAPTIONS[uiLang(language)] || CAPTIONS.english)(character.name);
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % lines.length), 3800);
    return () => clearInterval(id);
  }, [lines.length]);
  return (
    <div className="wait-stage">
      <div className="chaser" aria-hidden="true">
        {Array.from({ length: 12 }, (_, k) => <i key={k} style={{ "--i": k }} />)}
        <img src={character.image} alt="" />
      </div>
      <p key={i} className="wait-cap" style={{ color }} aria-hidden="true">{lines[i]}</p>
      <p role="status" aria-live="polite" style={{ color: subColor, fontSize: "0.88rem", fontWeight: 600, textAlign: "center", margin: 0, fontFamily: "Nunito, sans-serif" }}>{status}</p>
    </div>
  );
}
