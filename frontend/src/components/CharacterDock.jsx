import { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { CHARACTERS } from "../assets/characters";
import { getTheme } from "../utils/themes";
import { t } from "../utils/i18n";
import "../dock.css";

const CHARS = Object.values(CHARACTERS);
// Size the dock so that, fully magnified, it still fits the viewport
function dockSize() {
  const W = typeof window === "undefined" ? 1024 : window.innerWidth;
  const narrow = W < 520;
  const gap = narrow ? 6 : 10;
  const maxScale = narrow ? 1.7 : 2;
  const base = Math.max(38, Math.min(80, Math.floor((W - 32 - 40 - (CHARS.length - 1) * gap) / (CHARS.length + (maxScale - 1) * 2.3))));
  return { base, gap, maxScale };
}

function SwapIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />
    </svg>
  );
}

// Click the avatar, get a Mac-dock style row of friends: icons grow as the cursor
// (or a finger) passes over them, and clicking one picks it.
function DockOverlay({ character, language, onSelect, onClose }) {
  const [size, setSize] = useState(dockSize);
  const { base, gap, maxScale } = size;
  const [scales, setScales] = useState(() => CHARS.map(() => 1));
  const [active, setActive] = useState(-1);
  const refs = useRef([]);
  const centers = useRef([]);
  const measure = useCallback(() => {
    centers.current = refs.current.map((el) => {
      if (!el) return 0;
      const r = el.getBoundingClientRect();
      return r.left + r.width / 2 - (Number(el.dataset.off) || 0);
    });
  }, []);

  useLayoutEffect(() => { measure(); }, [measure, base]);
  useEffect(() => {
    const onResize = () => { setSize(dockSize()); setScales(CHARS.map(() => 1)); setTimeout(measure, 0); };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [measure]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const start = Math.max(0, CHARS.findIndex((c) => c.id === character));
    refs.current[start]?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [character, onClose]);

  const sigma = base * 1.1;
  const fromX = (x) => {
    let best = -1, bestD = Infinity;
    const next = centers.current.map((c, i) => {
      const d = Math.abs(x - c);
      if (d < bestD) { bestD = d; best = i; }
      return 1 + (maxScale - 1) * Math.exp(-(d * d) / (2 * sigma * sigma));
    });
    setScales(next);
    setActive(bestD < base * 1.3 ? best : -1);
  };
  const fromIndex = (idx) => {
    setScales(CHARS.map((_, i) => 1 + (maxScale - 1) * Math.exp(-((i - idx) ** 2) / 1.1)));
    setActive(idx);
  };
  const reset = () => { setScales(CHARS.map(() => 1)); setActive(-1); };

  const extra = scales.map((s) => base * (s - 1));
  const totalExtra = extra.reduce((a, b) => a + b, 0);
  const offsets = extra.map((e, i) => extra.slice(0, i).reduce((a, b) => a + b, 0) + e / 2 - totalExtra / 2);

  const onKeyNav = (e, i) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const n = (i + (e.key === "ArrowRight" ? 1 : -1) + CHARS.length) % CHARS.length;
      refs.current[n]?.focus();
    }
  };

  return createPortal(
    <div className="dock-back" role="presentation" onClick={onClose}>
      <div className="dock-wrap" role="dialog" aria-modal="true" aria-label={t(language, "switchFriend")} onClick={(e) => e.stopPropagation()}>
        <p className="dock-title">{t(language, "switchFriend")}</p>
        <div
          className="dock"
          style={{ height: base * maxScale + 34, gap, paddingLeft: 18 + totalExtra / 2, paddingRight: 18 + totalExtra / 2 }}
          onPointerMove={(e) => fromX(e.clientX)}
          onPointerDown={(e) => fromX(e.clientX)}
          onPointerLeave={reset}
        >
          {CHARS.map((c, i) => {
            const th = getTheme(c.id, false);
            const s = scales[i];
            return (
              <button
                key={c.id}
                ref={(el) => (refs.current[i] = el)}
                data-off={offsets[i]}
                className={`dock-item${c.id === character ? " current" : ""}`}
                style={{ width: base, height: base, transform: `translateX(${offsets[i]}px)`, "--glow": th.accent }}
                aria-label={c.name}
                aria-current={c.id === character ? "true" : undefined}
                onFocus={() => fromIndex(i)}
                onBlur={reset}
                onKeyDown={(e) => onKeyNav(e, i)}
                onClick={() => onSelect(c.id)}
              >
                <span className="dock-name" style={{ opacity: active === i ? 1 : 0, bottom: `calc(100% + ${extra[i]}px + 8px)` }}>{c.name}</span>
                <img src={c.image} alt="" draggable={false} style={{ transform: `scale(${s})` }} />
                <i className="dock-dot" style={{ background: c.id === character ? th.accent : "transparent" }} />
              </button>
            );
          })}
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function CharacterDock({ character, language = "english", onSelect, size = 64, showName = true, nameSuffix = null, darkMode }) {
  const [open, setOpen] = useState(false);
  const c = CHARACTERS[character];
  const th = getTheme(character, darkMode);
  const close = useCallback(() => setOpen(false), []);
  if (!c) return null;
  return (
    <>
      <button className="dock-trigger" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`${c.name}. ${t(language, "switchFriend")}`} style={{ "--ring": th.accent }}>
        <span className="dock-avatar" style={{ width: size, height: size }}>
          <img src={c.image} alt="" style={{ animation: "float 2.4s ease-in-out infinite" }} />
          <span className="dock-badge" style={{ background: th.accent }}><SwapIcon /></span>
        </span>
        {showName && (
          <span className="dock-label">
            {nameSuffix}
            <b style={{ color: th.text }}>{c.name}</b>
            <small style={{ color: th.sub }}>{t(language, "switchFriend")}</small>
          </span>
        )}
      </button>
      {open && <DockOverlay character={character} language={language} onSelect={(id) => { setOpen(false); if (id !== character) onSelect(id); }} onClose={close} />}
    </>
  );
}
