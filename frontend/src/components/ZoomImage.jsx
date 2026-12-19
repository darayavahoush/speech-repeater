import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const LABELS = {
  english: { open: "Enlarge picture", close: "Close", tap: "Tap anywhere to close" },
  hindi: { open: "तस्वीर बड़ी करें", close: "बंद करें", tap: "बंद करने के लिए कहीं भी दबाएँ" },
  kannada: { open: "ಚಿತ್ರವನ್ನು ದೊಡ್ಡದು ಮಾಡಿ", close: "ಮುಚ್ಚಿ", tap: "ಮುಚ್ಚಲು ಎಲ್ಲಿಯಾದರೂ ಒತ್ತಿ" },
};

// The picture, scaled up as far as the screen allows, with a margin for the close button.
function Viewer({ src, alt, language, onClose }) {
  const L = LABELS[language] || LABELS.english;
  const [size, setSize] = useState(null); // {w, h} in px once the picture's own shape is known
  const natural = useRef(null);
  const closeRef = useRef(null);

  const fit = () => {
    const n = natural.current;
    if (!n) return;
    const s = Math.min((window.innerWidth * 0.97) / n.w, (window.innerHeight * 0.88) / n.h);
    setSize({ w: Math.floor(n.w * s), h: Math.floor(n.h * s) });
  };

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", fit);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", fit);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return createPortal(
    <div className="zoom-backdrop" role="dialog" aria-modal="true" aria-label={alt || L.open} onClick={onClose}>
      <button ref={closeRef} type="button" className="zoom-close" aria-label={L.close} onClick={onClose}>✕</button>
      <img
        className="zoom-img"
        src={src}
        alt={alt || ""}
        draggable={false}
        style={size ? { width: size.w, height: size.h } : { opacity: 0 }}
        onLoad={(e) => { natural.current = { w: e.currentTarget.naturalWidth || 1, h: e.currentTarget.naturalHeight || 1 }; fit(); }}
      />
      <p className="zoom-tap">{L.tap}</p>
    </div>,
    document.body
  );
}

// A picture that opens full screen when clicked or touched. `style` and `className` go on the picture itself.
export default function ZoomImage({ src, alt = "", language = "english", style, className, wrapStyle }) {
  const [open, setOpen] = useState(false);
  const L = LABELS[language] || LABELS.english;
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button type="button" className="zoom-trigger" style={wrapStyle} aria-label={`${L.open}${alt ? `: ${alt}` : ""}`} onClick={() => setOpen(true)}>
        <img className={className} src={src} alt={alt} style={style} draggable={false} />
        <span className="zoom-badge" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6" /></svg>
        </span>
      </button>
      {open && <Viewer src={src} alt={alt} language={language} onClose={close} />}
    </>
  );
}
