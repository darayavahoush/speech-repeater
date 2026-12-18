import { useEffect, useState } from "react";
import { isCalm } from "../utils/calm";

const COPY = {
  english: {
    title: "Gotcha, thanks for catching us!",
    sub: (n) => `${n} didn't have a picture for this one, so a new one is being drawn just for you.`,
    lines: ["Sketching the shapes ✏️", "Adding the colours 🎨", "Almost ready ✨"],
    done: "Here it is!",
  },
  hindi: {
    title: "पकड़ लिया, बताने के लिए शुक्रिया!",
    sub: (n) => `${n} के पास इसकी तस्वीर नहीं थी, इसलिए आपके लिए नई तस्वीर बन रही है।`,
    lines: ["आकृतियाँ बना रहे हैं ✏️", "रंग भर रहे हैं 🎨", "बस तैयार है ✨"],
    done: "यह लो!",
  },
  kannada: {
    title: "ಸಿಕ್ಕಿತು, ಹೇಳಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದ!",
    sub: (n) => `${n} ಬಳಿ ಇದರ ಚಿತ್ರ ಇರಲಿಲ್ಲ, ಆದ್ದರಿಂದ ನಿಮಗಾಗಿ ಹೊಸ ಚಿತ್ರ ಬಿಡಿಸುತ್ತಿದ್ದೇವೆ.`,
    lines: ["ಆಕಾರಗಳನ್ನು ಬಿಡಿಸುತ್ತಿದ್ದೇವೆ ✏️", "ಬಣ್ಣ ತುಂಬುತ್ತಿದ್ದೇವೆ 🎨", "ಇನ್ನೇನು ಸಿದ್ಧ ✨"],
    done: "ಇಗೋ ನೋಡಿ!",
  },
};

// Shown while a new picture is being drawn: a pencil sketches on a card, a thank-you message, rotating status
// lines. When the picture arrives (`image`), the card flips to it with a sparkle burst, then `onDone` fires.
// With calm mode on nothing moves: the message stays and the picture simply appears.
export default function DrawingOverlay({ language = "english", buddyName = "Your friend", accent = "#7C5CFF", image, onDone }) {
  const c = COPY[language] || COPY.english;
  const [i, setI] = useState(0);
  const calm = isCalm();

  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % c.lines.length), 2600);
    return () => clearInterval(id);
  }, [c.lines.length]);

  useEffect(() => {
    if (!image) return undefined;
    const id = setTimeout(() => onDone?.(), calm ? 900 : 1900);
    return () => clearTimeout(id);
  }, [image, onDone, calm]);

  return (
    <div className="draw-overlay" role="status" aria-live="polite" style={{ "--da": accent }}>
      <div className={`draw-card${image ? " revealed" : ""}`}>
        {image ? (
          <img className="draw-result" src={image} alt="" />
        ) : (
          <svg className="draw-art" viewBox="0 0 120 120" aria-hidden="true">
            <circle className="d-s d1" cx="60" cy="64" r="34" />
            <path className="d-s d2" d="M38 52 L46 34 L56 48" />
            <path className="d-s d3" d="M82 52 L74 34 L64 48" />
            <path className="d-s d4" d="M48 70 Q60 82 72 70" />
            <g className="draw-pencil">
              <path d="M0 0 L14 -6 L50 -42 L44 -48 L8 -12 Z" />
              <path d="M0 0 L8 -12 L14 -6 Z" className="tip" />
            </g>
          </svg>
        )}
        {image && !calm && (
          <div className="draw-burst" aria-hidden="true">
            {Array.from({ length: 10 }, (_, k) => <i key={k} style={{ "--a": `${k * 36}deg` }} />)}
          </div>
        )}
      </div>
      <h2 className="draw-title">{image ? c.done : c.title}</h2>
      <p className="draw-sub">{image ? "" : c.sub(buddyName)}</p>
      {!image && <p key={i} className="draw-line">{c.lines[i]}</p>}
    </div>
  );
}
