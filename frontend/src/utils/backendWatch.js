import { useSyncExternalStore } from "react";

// Watches the calls to the Vaakify API so a slow or sleeping backend is explained to the
// child instead of looking like a frozen app.
//
// States: "ok" | "waking" (backend is starting up, retrying) | "down" (gave up) | "offline".
//
// - A tiny warm-up request goes out when the app opens and when the tab comes back after a
//   pause, so the backend is usually awake before anyone records anything.
// - While the backend has not answered recently, any API request that takes longer than a few
//   seconds shows "waking". Once it has answered, slow analysis requests do NOT show it:
//   the practice screens already have their own waiting scene for those.
// - GET requests are retried on a network failure or a 502/503/504. POST requests are
//   retried only on 502/503 (the server did not run them), never for /billing/.
export function createWatch({
  fetch: nativeFetch,
  base,
  slowMs = 4000,
  awakeMs = 4 * 60 * 1000,
  retryDelays = [1500, 3000, 6000],
  now = () => Date.now(),
  isOnline = () => (typeof navigator === "undefined" ? true : navigator.onLine !== false),
} = {}) {
  let state = "ok";
  let lastOk = 0;
  let inflight = 0;
  let warming = false;
  const listeners = new Set();

  const set = (s) => {
    if (s === state) return;
    state = s;
    listeners.forEach((f) => f());
  };
  const awake = () => now() - lastOk < awakeMs;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const isApi = (url) => typeof url === "string" && url.startsWith(base);

  function retryAllowed(method, url, init) {
    if (method === "GET" || method === "HEAD") return { network: true, statuses: [502, 503, 504] };
    if (url.includes("/billing/")) return null;
    const body = init && init.body;
    if (body != null && typeof body !== "string" && !(typeof FormData !== "undefined" && body instanceof FormData)) return null;
    return { network: false, statuses: [502, 503] };
  }

  async function apiFetch(input, init) {
    const method = ((init && init.method) || "GET").toUpperCase();
    const rule = typeof input === "string" ? retryAllowed(method, input, init) : null;
    inflight++;
    const slowTimer = awake() ? null : setTimeout(() => {
      if (inflight > 0 && !awake() && state !== "down") set(isOnline() ? "waking" : "offline");
    }, slowMs);
    try {
      for (let attempt = 0; ; attempt++) {
        let res = null;
        let err = null;
        try { res = await nativeFetch(input, init); } catch (e) { err = e; }
        if (err && err.name === "AbortError") throw err;
        const badGateway = res && rule && rule.statuses.includes(res.status);
        const netFail = !!err;
        if (!badGateway && !netFail) {
          lastOk = now();
          set("ok");
          return res;
        }
        const canRetry = rule && attempt < retryDelays.length && (badGateway || rule.network);
        if (canRetry) {
          set(isOnline() ? "waking" : "offline");
          await sleep(retryDelays[attempt]);
          continue;
        }
        set(isOnline() ? "down" : "offline");
        if (err) throw err;
        return res;
      }
    } finally {
      if (slowTimer) clearTimeout(slowTimer);
      inflight--;
      if (inflight === 0 && state === "waking") set("ok");
    }
  }

  function warm() {
    if (warming) return;
    warming = true;
    apiFetch(`${base}/`, { cache: "no-store" }).catch(() => {}).finally(() => { warming = false; });
  }

  return {
    fetch: (input, init) => {
      const url = typeof input === "string" ? input : input && input.url;
      return isApi(url) ? apiFetch(input, init) : nativeFetch(input, init);
    },
    warm,
    retryNow() { if (state !== "ok") set(isOnline() ? "waking" : "offline"); warm(); },
    wakeIfStale() { if (!awake()) warm(); },
    setOnline(online) { if (!online) set("offline"); else { if (state === "offline") set("ok"); warm(); } },
    getState: () => state,
    subscribe(cb) { listeners.add(cb); return () => listeners.delete(cb); },
  };
}

let watch = null;

// Call once, before the app renders.
export function installBackendWatch(base) {
  if (watch || typeof window === "undefined") return;
  watch = createWatch({ fetch: window.fetch.bind(window), base });
  window.fetch = watch.fetch;
  window.addEventListener("online", () => watch.setOnline(true));
  window.addEventListener("offline", () => watch.setOnline(false));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") watch.wakeIfStale(); });
  if (navigator.onLine === false) watch.setOnline(false); else watch.warm();
}

export function retryBackend() { if (watch) watch.retryNow(); }

export function useBackendStatus() {
  return useSyncExternalStore(
    (cb) => (watch ? watch.subscribe(cb) : () => {}),
    () => (watch ? watch.getState() : "ok"),
    () => "ok",
  );
}
