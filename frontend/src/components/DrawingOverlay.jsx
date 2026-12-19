import { useEffect, useState } from "react";
import { isCalm } from "../utils/calm";

const COPY = {
  english: {
    title: "Gotcha, thanks for catching us!",
    sub: (n) => `${n} didn't have a picture for this one, so a new one is being drawn just for you.`,
    lines: ["Sketching the shapes ✏️", "Adding the colours 🎨", "Almost ready ✨"],
    done: "Here it is!",
    redrawTitle: "Oops, let's fix that!",
    redrawSub: (n) => `${n} is drawing a better picture for you.`,
    eta: "This usually takes about 30 seconds.",
    bgNew: "Practise something else meanwhile",
    bgRedraw: "Keep practising meanwhile",
    notify: "We'll tell you the moment it's ready.",
    failed: "Couldn't draw that one. Please try again.",
    ok: "OK",
  },
  hindi: {
    title: "पकड़ लिया, बताने के लिए शुक्रिया!",
    sub: (n) => `${n} के पास इसकी तस्वीर नहीं थी, इसलिए आपके लिए नई तस्वीर बन रही है।`,
    lines: ["आकृतियाँ बना रहे हैं ✏️", "रंग भर रहे हैं 🎨", "बस तैयार है ✨"],
    done: "यह लो!",
    redrawTitle: "अरे, ठीक करते हैं!",
    redrawSub: (n) => `${n} आपके लिए बेहतर तस्वीर बना रहे हैं।`,
    eta: "इसमें आमतौर पर लगभग 30 सेकंड लगते हैं।",
    bgNew: "इस बीच कुछ और अभ्यास करें",
    bgRedraw: "इस बीच अभ्यास जारी रखें",
    notify: "तैयार होते ही हम आपको बता देंगे।",
    failed: "यह तस्वीर नहीं बन सकी। कृपया फिर कोशिश करें।",
    ok: "ठीक है",
  },
  kannada: {
    title: "ಸಿಕ್ಕಿತು, ಹೇಳಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದ!",
    sub: (n) => `${n} ಬಳಿ ಇದರ ಚಿತ್ರ ಇರಲಿಲ್ಲ, ಆದ್ದರಿಂದ ನಿಮಗಾಗಿ ಹೊಸ ಚಿತ್ರ ಬಿಡಿಸುತ್ತಿದ್ದೇವೆ.`,
    lines: ["ಆಕಾರಗಳನ್ನು ಬಿಡಿಸುತ್ತಿದ್ದೇವೆ ✏️", "ಬಣ್ಣ ತುಂಬುತ್ತಿದ್ದೇವೆ 🎨", "ಇನ್ನೇನು ಸಿದ್ಧ ✨"],
    done: "ಇಗೋ ನೋಡಿ!",
    redrawTitle: "ಓಹ್, ಸರಿಪಡಿಸೋಣ!",
    redrawSub: (n) => `${n} ನಿಮಗಾಗಿ ಉತ್ತಮ ಚಿತ್ರ ಬಿಡಿಸುತ್ತಿದ್ದೇವೆ.`,
    eta: "ಇದಕ್ಕೆ ಸಾಮಾನ್ಯವಾಗಿ ಸುಮಾರು 30 ಸೆಕೆಂಡ್ ಬೇಕು.",
    bgNew: "ಅಷ್ಟರಲ್ಲಿ ಬೇರೆ ಏನಾದರೂ ಅಭ್ಯಾಸ ಮಾಡಿ",
    bgRedraw: "ಅಷ್ಟರಲ್ಲಿ ಅಭ್ಯಾಸ ಮುಂದುವರಿಸಿ",
    notify: "ಸಿದ್ಧವಾದ ತಕ್ಷಣ ನಿಮಗೆ ತಿಳಿಸುತ್ತೇವೆ.",
    failed: "ಈ ಚಿತ್ರ ಬಿಡಿಸಲಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    ok: "ಸರಿ",
  },
};

// Shown while a picture is being drawn (about 30 seconds): a pencil sketches on a card, a message, a progress bar
// and a way to carry on with something else. When the picture arrives (`image`), the card flips to it with a
// sparkle burst, then `onDone` fires. `onBackground` lets the teacher leave while it keeps drawing; `failed`
// swaps the wait for an error with an OK button (`onClose`). With calm mode on nothing moves.
const DRAW_SECONDS = 30;

// Climbs quickly, then slows, and never reaches the end until the picture is really there.
function useProgress(startedAt, active) {
  const [pct, setPct] = useState(4);
  useEffect(() => {
    if (!active) return undefined;
    const tick = () => {
      const t = (Date.now() - (startedAt || Date.now())) / 1000;
      setPct(Math.round(Math.min(94, 4 + 90 * (1 - Math.exp(-t / (DRAW_SECONDS * 0.5))))));
    };
    tick();
    const id = setInterval(tick, 400);
    return () => clearInterval(id);
  }, [startedAt, active]);
  return pct;
}

export default function DrawingOverlay({ language = "english", buddyName = "Your friend", accent = "#7C5CFF", image, kind = "new", startedAt, failed = false, onBackground, onClose, onDone }) {
  const c = COPY[language] || COPY.english;
  const [i, setI] = useState(0);
  const calm = isCalm();
  const waiting = !image && !failed;
  const pct = useProgress(startedAt, waiting);

  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % c.lines.length), 2600);
    return () => clearInterval(id);
  }, [c.lines.length]);

  useEffect(() => {
    if (!image) return undefined;
    const id = setTimeout(() => onDone?.(), calm ? 1200 : 2400);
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
      <h2 className="draw-title">{image ? c.done : failed ? c.failed : kind === "redraw" ? c.redrawTitle : c.title}</h2>
      {waiting && <p className="draw-sub">{kind === "redraw" ? c.redrawSub(buddyName) : c.sub(buddyName)}</p>}
      {waiting && !image && <p key={i} className="draw-line">{c.lines[i]}</p>}
      {waiting && (
        <div className="draw-wait">
          <div className="draw-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={c.eta}>
            <i style={{ width: `${pct}%` }} />
          </div>
          <p className="draw-eta">{c.eta}</p>
          {onBackground && (
            <>
              <button type="button" className="draw-bg" onClick={onBackground}>{kind === "redraw" ? c.bgRedraw : c.bgNew}</button>
              <p className="draw-note">{c.notify}</p>
            </>
          )}
        </div>
      )}
      {failed && <button type="button" className="draw-bg" onClick={onClose}>{c.ok}</button>}
    </div>
  );
}
