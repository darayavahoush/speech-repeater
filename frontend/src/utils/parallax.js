// Vaakify parallax: drives CSS variables that parallax.css turns into layer movement.
//  - cursor on desktop, device tilt on phones, scroll everywhere
//  - far layer moves little, near layer moves more, which gives the depth effect
//  - respects "reduce motion": nothing moves, layers stay still
// Call initParallax() once (returns a cleanup fn).

import { calmNow } from "./calm";

const FAR_TILE = 640;   // must match --px-far-tile in parallax.css
const NEAR_TILE = 480;  // must match --px-near-tile in parallax.css

export function initParallax() {
  if (typeof window === "undefined") return () => {};
  const root = document.documentElement;
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (mq.matches) return () => {};

  let tx = 0, ty = 0;       // target, -1..1
  let cx = 0, cy = 0;       // current (smoothed)
  let tiltSeen = 0;         // last time a tilt event arrived
  let raf = 0;
  let lastY = -1, lastX = -1, lastS = -1;

  const clamp = (v) => Math.max(-1, Math.min(1, v));

  const onMove = (e) => {
    if (calmNow()) return;
    if (e.pointerType === "touch") return;
    if (performance.now() - tiltSeen < 1500) return;
    tx = clamp((e.clientX / window.innerWidth) * 2 - 1);
    ty = clamp((e.clientY / window.innerHeight) * 2 - 1);
    start();
  };
  const onTilt = (e) => {
    if (calmNow()) return;
    if (e.gamma == null || e.beta == null) return;
    tiltSeen = performance.now();
    tx = clamp(e.gamma / 30);
    ty = clamp((e.beta - 45) / 30);
    start();
  };
  const onScroll = () => start();

  // iOS only gives tilt after a tap-triggered permission request.
  let askedTilt = false;
  const askTilt = () => {
    if (askedTilt) return;
    askedTilt = true;
    const D = window.DeviceOrientationEvent;
    if (D && typeof D.requestPermission === "function") {
      D.requestPermission().then((r) => { if (r === "granted") window.addEventListener("deviceorientation", onTilt); }).catch(() => {});
    }
  };

  const tick = () => {
    raf = 0;
    cx += (tx - cx) * 0.08;
    cy += (ty - cy) * 0.08;
    const sy = window.scrollY || 0;
    const fx = +cx.toFixed(3), fy = +cy.toFixed(3);
    const s = Math.round(sy);
    if (fx !== lastX || fy !== lastY || s !== lastS) {
      lastX = fx; lastY = fy; lastS = s;
      root.style.setProperty("--px", String(fx));
      root.style.setProperty("--py", String(fy));
      // scroll wraps inside one tile so the pattern never runs out
      root.style.setProperty("--sy-far", `${-((sy * 0.12) % FAR_TILE)}px`);
      root.style.setProperty("--sy-near", `${-((sy * 0.32) % NEAR_TILE)}px`);
    }
    if (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002) start();
  };
  function start() { if (!raf) raf = requestAnimationFrame(tick); }

  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("deviceorientation", onTilt);
  window.addEventListener("pointerdown", askTilt, { once: true, passive: true });
  start();

  return () => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("deviceorientation", onTilt);
    window.removeEventListener("pointerdown", askTilt);
    if (raf) cancelAnimationFrame(raf);
  };
}
