import { useCalm, setCalm } from "../utils/calm";

// Sits next to the text-size button. Pressed = all motion is off.
export default function CalmButton() {
  const calm = useCalm();
  return (
    <button
      className="calm-btn"
      aria-pressed={calm}
      aria-label={calm ? "Calm mode is on. Tap to bring back animations" : "Calm mode is off. Tap to stop all movement"}
      title={calm ? "Calm mode on" : "Calm mode: stop all movement"}
      onClick={() => setCalm(!calm)}
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14" />
        <path d="M5 19c3-5 6-8 10-10" />
      </svg>
      <span className="calm-btn-tag" aria-hidden="true">{calm ? "Calm on" : "Calm"}</span>
    </button>
  );
}
