import { useDrawJobs, finishJob } from "../utils/drawJobs";

const COPY = {
  english: {
    drawing: (w) => `Drawing “${w}”…`,
    readyNew: (w) => `“${w}” is ready and saved!`,
    readyRedraw: (w) => `New picture for “${w}” is ready!`,
    failed: (w) => `Couldn't draw “${w}”. Please try again.`,
    practise: "Practise now",
    ok: "OK",
  },
  hindi: {
    drawing: (w) => `“${w}” बना रहे हैं…`,
    readyNew: (w) => `“${w}” तैयार है और सेव हो गया!`,
    readyRedraw: (w) => `“${w}” की नई तस्वीर तैयार है!`,
    failed: (w) => `“${w}” की तस्वीर नहीं बन सकी। कृपया फिर कोशिश करें।`,
    practise: "अभी अभ्यास करें",
    ok: "ठीक है",
  },
  kannada: {
    drawing: (w) => `“${w}” ಬಿಡಿಸುತ್ತಿದ್ದೇವೆ…`,
    readyNew: (w) => `“${w}” ಸಿದ್ಧ, ಉಳಿಸಲಾಗಿದೆ!`,
    readyRedraw: (w) => `“${w}” ಗೆ ಹೊಸ ಚಿತ್ರ ಸಿದ್ಧ!`,
    failed: (w) => `“${w}” ಬಿಡಿಸಲಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.`,
    practise: "ಈಗ ಅಭ್ಯಾಸ ಮಾಡಿ",
    ok: "ಸರಿ",
  },
};

// Pills and toasts for pictures drawn in the background: "Drawing…" while it runs, then a message with a
// button when the word is ready and saved. Shown on every screen, so leaving the input screen loses nothing.
export default function DrawToasts({ language = "english", accent = "#7C5CFF", onPractise }) {
  const c = COPY[language] || COPY.english;
  const jobs = useDrawJobs().filter((j) => j.background);
  if (!jobs.length) return null;
  return (
    <div className="draw-toasts" role="region" aria-live="polite">
      {jobs.map((j) => {
        if (j.status === "running") {
          return (
            <div key={j.id} className="draw-toast running" style={{ "--da": accent }}>
              <span className="draw-spin" aria-hidden="true" />
              <span>{c.drawing(j.label)}</span>
            </div>
          );
        }
        const ok = j.status === "done";
        return (
          <div key={j.id} className={`draw-toast ${ok ? "ready" : "bad"}`} style={{ "--da": accent }}>
            <span>{ok ? (j.kind === "redraw" ? c.readyRedraw(j.label) : c.readyNew(j.label)) : c.failed(j.label)}</span>
            {ok && j.kind === "new" && j.result?.word && (
              <button type="button" onClick={() => { finishJob(j.id); onPractise?.(j.result); }}>{c.practise}</button>
            )}
            <button type="button" className="plain" onClick={() => finishJob(j.id)}>{c.ok}</button>
          </div>
        );
      })}
    </div>
  );
}
