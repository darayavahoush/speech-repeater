// Downloads the screens a child is likely to open next while the browser is idle, so the
// loading splash rarely shows. Same import() paths as the lazy() calls in App.jsx, so the
// bundler shares the chunks. Skipped on Data Saver and very slow connections.
const WAVES = [
  [
    () => import("../components/LanguageSelect"),
    () => import("../components/CharacterSelect"),
    () => import("../components/Login"),
    () => import("../components/Signup"),
  ],
  [
    () => import("../components/TherapistInput"),
    () => import("../components/PracticeScreen"),
    () => import("../components/ResultScreen"),
  ],
];

export function prefetchScreens() {
  const c = typeof navigator !== "undefined" ? navigator.connection : null;
  if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ""))) return;
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 300));
  WAVES.forEach((wave, w) => {
    setTimeout(() => idle(() => wave.forEach((load) => load().catch(() => {}))), w * 2500);
  });
}
