import "../auth.css";
import { CHARACTERS } from "../assets/characters";
import VaakifyMark from "./VaakifyMark";
import ManasBadge from "./ManasBadge";

// A voice waveform in gold, echoing the line-art in the logo.
export function SoundWave({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 600 200" fill="none" aria-hidden="true" preserveAspectRatio="none">
      <path
        className="sw-line"
        pathLength="1"
        stroke="#F0DDB0"
        strokeOpacity="0.55"
        strokeWidth="2"
        strokeLinecap="round"
        d="M0 100 L110 100 C125 100 125 70 140 70 C155 70 155 140 170 140 C185 140 185 40 205 40 C225 40 225 165 250 165 C275 165 275 20 305 20 C335 20 335 180 360 180 C385 180 385 50 410 50 C430 50 430 130 450 130 C465 130 465 85 480 85 C495 85 495 100 510 100 L600 100"
      />
    </svg>
  );
}

export function Cast({ all = false }) {
  const C = CHARACTERS;
  if (all) {
    // Who's continuing: the whole friend group, the two tallest in the middle.
    return (
      <div className="cast cast-all">
        <img className="cast-s" src={C.MIRA.image} alt={C.MIRA.name} />
        <img className="cast-s" src={C.ZARA.image} alt={C.ZARA.name} />
        <img className="cast-c" src={C.BOLT.image} alt={C.BOLT.name} />
        <img className="cast-c" src={C.BEEP.image} alt={C.BEEP.name} />
        <img className="cast-s" src={C.ECHO.image} alt={C.ECHO.name} />
        <img className="cast-s" src={C.NOVA.image} alt={C.NOVA.name} />
      </div>
    );
  }
  return (
    <div className="cast">
      <img className="cast-s" src={C.ZARA.image} alt={C.ZARA.name} />
      <img className="cast-c" src={C.BOLT.image} alt={C.BOLT.name} />
      <img className="cast-s" src={C.BEEP.image} alt={C.BEEP.name} />
    </div>
  );
}

// Dark brand panel: a compact band on phones, a full left half on desktop.
export default function AuthAside() {
  return (
    <aside className="auth-aside">
      <div className="auth-brand">
        <VaakifyMark size={44} />
        <span>Vaakify</span>
      </div>
      <ManasBadge style={{ position: "relative", zIndex: 1, alignSelf: "flex-start", marginTop: "14px" }} />
      <div className="auth-aside-body">
        <p className="auth-quote">Say it again, with someone in your corner.</p>
        <p className="auth-quote-sub">Your practice buddy is ready when you are.</p>
      </div>
      <SoundWave className="hp-wave" />
      <Cast />
    </aside>
  );
}
