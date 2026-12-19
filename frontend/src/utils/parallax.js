// Vaakify parallax: drives CSS variables that parallax.css turns into layer movement.
//  - cursor on desktop, device tilt on phones, scroll everywhere
//  - the layers behind the content and the characters in front move in opposite directions
//  - movement eases toward the target by elapsed time, so it feels the same at 60 and 120 fps
//  - the cursor leaving the window eases everything back to centre
//  - calm mode and "reduce motion": nothing moves, and calm mode snaps everything back to rest
// Call initParallax() once (returns a cleanup fn).

import { calmNow } from "./calm";

// Tile sizes live in parallax.css (--px-far-tile / --px-near-tile) so the two cannot drift apart.
const readTile = (name, fallback) => {
  const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
  return v > 0 ? v : fallback;
};

const SETTLE_MS = 150;     // time constant of the easing: smaller is snappier
const EPS = 0.002;         // stop animating once we are this close to the target

export function initParallax() {
  if (typeof window === "undefined") return () => {};
  const root = document.documentElement;
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (mq.matches) return () => {};

  const FAR_TILE = readTile("--px-far-tile", 640);
  const NEAR_TILE = readTile("--px-near-tile", 600);

  let tx = 0, ty = 0;       // target, -1..1
  let cx = 0, cy = 0;       // current (smoothed)
  let tiltSeen = 0;         // last time a tilt event arrived
  let raf = 0;
  let last = 0;             // timestamp of the previous frame
  let lastY = NaN, lastX = NaN, lastS = NaN;

  const clamp = (v) => Math.max(-1, Math.min(1, v));

  const write = () => {
    const sy = window.scrollY || 0;
    const fx = +cx.toFixed(3), fy = +cy.toFixed(3);
    const s = Math.round(sy);
    if (fx === lastX && fy === lastY && s === lastS) return;
    lastX = fx; lastY = fy; lastS = s;
    root.style.setProperty("--px", String(fx));
    root.style.setProperty("--py", String(fy));
    // scroll wraps inside one tile so the pattern never runs out
    root.style.setProperty("--sy-far", `${-((sy * 0.12) % FAR_TILE)}px`);
    root.style.setProperty("--sy-near", `${-((sy * 0.32) % NEAR_TILE)}px`);
  };

  const onMove = (e) => {
    if (calmNow()) return;
    if (e.pointerType === "touch") return;
    if (performance.now() - tiltSeen < 1500) return;
    tx = clamp((e.clientX / window.innerWidth) * 2 - 1);
    ty = clamp((e.clientY / window.innerHeight) * 2 - 1);
    start();
  };
  // the cursor left the window: drift back to the middle instead of freezing off to one side
  const onLeave = (e) => {
    if (e.relatedTarget) return;
    tx = 0; ty = 0;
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
  // calm mode just switched on: put every layer back at rest right away (calm.css stops the
  // easing, so without this they would stay stuck wherever they happened to be)
  const onCalm = () => {
    if (!calmNow()) return;
    tx = ty = cx = cy = 0;
    lastX = lastY = lastS = NaN;
    write();
  };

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

  const tick = (now) => {
    raf = 0;
    // ease by elapsed time; cap dt so a backgrounded tab does not jump on return
    const dt = last ? Math.min(now - last, 64) : 16;
    last = now;
    const k = 1 - Math.exp(-dt / SETTLE_MS);
    cx += (tx - cx) * k;
    cy += (ty - cy) * k;
    write();
    if (Math.abs(tx - cx) > EPS || Math.abs(ty - cy) > EPS) start();
    else last = 0;
  };
  function start() { if (!raf) raf = requestAnimationFrame(tick); }

  window.addEventListener("pointermove", onMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("deviceorientation", onTilt);
  window.addEventListener("calmchange", onCalm);
  window.addEventListener("pointerdown", askTilt, { once: true, passive: true });
  start();

  return () => {
    window.removeEventListener("pointermove", onMove);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("deviceorientation", onTilt);
    window.removeEventListener("calmchange", onCalm);
    window.removeEventListener("pointerdown", askTilt);
    if (raf) cancelAnimationFrame(raf);
  };
}
