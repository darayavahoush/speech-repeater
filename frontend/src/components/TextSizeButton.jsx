import { useEffect, useState } from "react";

// Everything is sized in rem, so changing the root size scales the whole app.
const SIZES = [["A", "125%"], ["A+", "140%"], ["A++", "155%"]];

export default function TextSizeButton() {
  const [i, setI] = useState(() => {
    try { return Number(localStorage.getItem("textSize")) % SIZES.length || 0; } catch { return 0; }
  });
  useEffect(() => {
    document.documentElement.style.fontSize = SIZES[i][1];
    try { localStorage.setItem("textSize", String(i)); } catch { /* private mode */ }
  }, [i]);
  return (
    <button className="textsize-btn" onClick={() => setI((i + 1) % SIZES.length)} aria-label={`Text size ${SIZES[i][0]}. Tap to change`}
      style={{ position: "fixed", left: "12px", bottom: "12px", zIndex: 40, minWidth: "52px", height: "52px", borderRadius: "999px", border: "2px solid #3A2E2C", background: "#fff", color: "#3A2E2C", fontWeight: 700, fontSize: "0.9rem", cursor: "pointer" }}>
      {SIZES[i][0]}
    </button>
  );
}
