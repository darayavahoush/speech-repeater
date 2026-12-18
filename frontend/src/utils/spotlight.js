// Soft light that follows the cursor over any element with class "fx-spot".
// Mouse devices only; touch devices skip it.
export function initSpotlight() {
  if (typeof window === "undefined" || !window.matchMedia("(hover: hover)").matches) return () => {};
  let raf = 0, ev = null;
  const on = (e) => {
    ev = e;
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const el = ev.target?.closest?.(".fx-spot");
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${ev.clientX - r.left}px`);
      el.style.setProperty("--my", `${ev.clientY - r.top}px`);
    });
  };
  window.addEventListener("pointermove", on, { passive: true });
  return () => { window.removeEventListener("pointermove", on); if (raf) cancelAnimationFrame(raf); };
}
