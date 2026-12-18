// Calm mode: one switch that turns off all movement (parallax, confetti, pulsing, hover grow,
// the lilac-chaser dots, the sparkle cursor trail). Some children find motion overwhelming.
//  - the person's own choice is remembered; until they choose, we follow the device's "reduce motion"
//  - sets data-calm on <html>; calm.css does the rest
import { useSyncExternalStore } from "react";

const KEY = "calm";
const EVT = "calmchange";

const deviceWantsLess = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function isCalm() {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "1") return true;
    if (v === "0") return false;
  } catch { /* private mode */ }
  return deviceWantsLess();
}

function apply(on) {
  document.documentElement.toggleAttribute("data-calm", on);
}

export function initCalm() { apply(isCalm()); }

export function setCalm(on) {
  try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* private mode */ }
  apply(on);
  window.dispatchEvent(new Event(EVT));
}

// Non-React code (cursor trail, parallax) asks this each time it is about to move something.
export const calmNow = () => typeof document !== "undefined" && document.documentElement.hasAttribute("data-calm");

const subscribe = (cb) => { window.addEventListener(EVT, cb); return () => window.removeEventListener(EVT, cb); };
export function useCalm() { return useSyncExternalStore(subscribe, calmNow, () => false); }
