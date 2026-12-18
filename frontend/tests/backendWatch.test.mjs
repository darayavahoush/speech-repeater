import test from "node:test";
import assert from "node:assert/strict";
import { createWatch } from "../src/utils/backendWatch.js";

const BASE = "https://api.test";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = (status) => ({ status, ok: status >= 200 && status < 300 });

// A fake fetch that plays back a script of outcomes: a status number, an Error, or {delay, status}.
function script(outcomes) {
  const calls = [];
  const f = async (url, init) => {
    calls.push({ url, init });
    const o = outcomes[Math.min(calls.length - 1, outcomes.length - 1)];
    if (o instanceof Error) throw o;
    if (typeof o === "object") { await sleep(o.delay); return res(o.status); }
    return res(o);
  };
  f.calls = calls;
  return f;
}
const make = (f, extra = {}) => createWatch({ fetch: f, base: BASE, slowMs: 30, retryDelays: [5, 5, 5], isOnline: () => true, ...extra });
const seen = (w) => { const s = []; w.subscribe(() => s.push(w.getState())); return s; };

test("GET retries through 503s and ends ok", async () => {
  const f = script([503, 503, 200]);
  const w = make(f); const s = seen(w);
  const r = await w.fetch(`${BASE}/progress/1`);
  assert.equal(r.status, 200);
  assert.equal(f.calls.length, 3);
  assert.ok(s.includes("waking"));
  assert.equal(w.getState(), "ok");
});

test("GET gives up after the retries and reports down", async () => {
  const f = script([503]);
  const w = make(f);
  const r = await w.fetch(`${BASE}/characters`);
  assert.equal(r.status, 503);
  assert.equal(f.calls.length, 4);
  assert.equal(w.getState(), "down");
});

test("GET retries a network failure, then throws and reports down", async () => {
  const f = script([new TypeError("Failed to fetch")]);
  const w = make(f);
  await assert.rejects(() => w.fetch(`${BASE}/characters`), TypeError);
  assert.equal(f.calls.length, 4);
  assert.equal(w.getState(), "down");
});

test("POST retries 502/503 only", async () => {
  const f = script([503, 200]);
  const w = make(f);
  const r = await w.fetch(`${BASE}/speak/word`, { method: "POST", body: new FormData() });
  assert.equal(r.status, 200);
  assert.equal(f.calls.length, 2);
});

test("POST is not retried on 504, a network failure, /billing/, or a stream body", async () => {
  for (const [path, outcome, body] of [
    ["/speak/word", 504, "x"],
    ["/speak/word", new TypeError("x"), "x"],
    ["/billing/create-order", 503, "x"],
    ["/speak/word", 503, new ReadableStream()],
  ]) {
    const f = script([outcome]);
    const w = make(f);
    try { await w.fetch(`${BASE}${path}`, { method: "POST", body }); } catch { /* expected for the network case */ }
    assert.equal(f.calls.length, 1, `${path} ${String(outcome)}`);
  }
});

test("aborted requests are not retried and do not flip the state", async () => {
  const err = Object.assign(new Error("aborted"), { name: "AbortError" });
  const f = script([err]);
  const w = make(f);
  await assert.rejects(() => w.fetch(`${BASE}/progress/1`), { name: "AbortError" });
  assert.equal(f.calls.length, 1);
  assert.equal(w.getState(), "ok");
});

test("a slow first request shows waking, then clears", async () => {
  const f = script([{ delay: 120, status: 200 }]);
  const w = make(f); const s = seen(w);
  await w.fetch(`${BASE}/`);
  assert.deepEqual(s, ["waking", "ok"]);
});

test("once the backend has answered, slow analysis does not show waking", async () => {
  const f = script([200, { delay: 120, status: 200 }]);
  const w = make(f);
  await w.fetch(`${BASE}/`);
  const s = seen(w);
  await w.fetch(`${BASE}/speak/word`, { method: "POST", body: "x" });
  assert.deepEqual(s, []);
});

test("after a long pause the backend counts as possibly asleep again", async () => {
  let t = 0;
  const f = script([200, { delay: 120, status: 200 }]);
  const w = make(f, { now: () => t, awakeMs: 1000 });
  await w.fetch(`${BASE}/`);
  t = 5000;
  const s = seen(w);
  await w.fetch(`${BASE}/progress/1`);
  assert.deepEqual(s, ["waking", "ok"]);
});

test("offline is reported, and coming back online warms the backend", async () => {
  const f = script([200]);
  const w = make(f); const s = seen(w);
  w.setOnline(false);
  assert.equal(w.getState(), "offline");
  w.setOnline(true);
  await sleep(20);
  assert.equal(w.getState(), "ok");
  assert.equal(f.calls.length, 1);
  assert.deepEqual(s.slice(0, 2), ["offline", "ok"]);
});

test("Try again moves down to waking and ends ok when the backend answers", async () => {
  const f = script([503, 503, 503, 503, 200]);
  const w = make(f);
  await w.fetch(`${BASE}/characters`);
  assert.equal(w.getState(), "down");
  w.retryNow();
  assert.equal(w.getState(), "waking");
  await sleep(40);
  assert.equal(w.getState(), "ok");
});

test("only API calls are tracked", async () => {
  const f = script([503]);
  const w = make(f);
  const r = await w.fetch("https://accounts.google.com/x");
  assert.equal(r.status, 503);
  assert.equal(f.calls.length, 1);
  assert.equal(w.getState(), "ok");
});
