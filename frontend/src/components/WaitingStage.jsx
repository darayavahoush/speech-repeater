import { useEffect, useState } from "react";
import { t } from "../utils/i18n";
import { isCalm } from "../utils/calm";

// While the recording is analysed: the buddy sits on a glowing stage with orbiting sparkles and a live
// sound bar, and the sounds of the word are tiles the child can tap (each one makes the buddy hop).
// With calm mode on nothing moves by itself: the tiles stay still and only react to a tap.
export default function WaitingStage({ character, language, color, subColor, accent, cardBg, tiles = [], status }) {
  const [i, setI] = useState(0);
  const [lit, setLit] = useState(-1);
  const [popped, setPopped] = useState(-1);
  const [hop, setHop] = useState(0);
  const lines = t(language, "waitCaps", character.name);

  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % lines.length), 3800);
    return () => clearInterval(id);
  }, [lines.length]);

  // Light the tiles one after another, like saying the word slowly.
  useEffect(() => {
    if (tiles.length === 0 || isCalm()) return;
    const id = setInterval(() => setLit((n) => (n + 1) % (tiles.length + 1)), 750);
    return () => clearInterval(id);
  }, [tiles.length]);

  const tap = (k) => { setLit(k); setPopped(k); setHop((h) => h + 1); };

  return (
    <div className="wait-stage" style={{ "--wa": accent }}>
      <div className="wait-scene" aria-hidden="true">
        <div className="wait-glow" />
        <div className="wait-orbit">
          {["✦", "♪", "✧", "♫", "✦", "♪"].map((g, k) => <i key={k} style={{ "--a": `${k * 60}deg` }}><span>{g}</span></i>)}
        </div>
        <img key={hop} className={`wait-buddy${hop ? " hop" : ""}`} src={character.image} alt="" />
      </div>
      <div className="wait-eq" aria-hidden="true">
        {Array.from({ length: 11 }, (_, k) => <i key={k} style={{ "--k": k }} />)}
      </div>
      <p key={i} className="wait-cap" style={{ color }} aria-hidden="true">{lines[i]}</p>
      {tiles.length > 0 && (
        <div className="wait-tiles">
          {tiles.map((label, k) => (
            <button
              key={`${k}-${popped === k ? hop : 0}`}
              type="button"
              className={`wait-tile${lit === k ? " lit" : ""}${popped === k ? " pop" : ""}`}
              style={{ background: lit === k ? accent : cardBg, borderColor: `${accent}88`, color: lit === k ? "#fff" : accent }}
              onClick={() => tap(k)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <p role="status" aria-live="polite" style={{ color: subColor, fontSize: "0.88rem", fontWeight: 600, textAlign: "center", margin: 0, fontFamily: "Nunito, sans-serif" }}>{status}</p>
    </div>
  );
}
