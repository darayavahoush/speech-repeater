// Drawing a new picture takes about 30 seconds. The request lives here, not inside a screen, so the teacher
// can leave the waiting card, practise something else, and still be told when the word is ready.
//   kind "new":    a typed word with no picture yet; `result` is the full /input-word reply, ready to practise.
//   kind "redraw": a replacement picture for the word being practised.
import { useSyncExternalStore } from "react";

let jobs = [];          // newest last
let nextId = 1;
const listeners = new Set();

const emit = () => { jobs = [...jobs]; listeners.forEach((fn) => fn()); };
const patch = (id, fields) => { jobs = jobs.map((j) => (j.id === id ? { ...j, ...fields } : j)); listeners.forEach((fn) => fn()); };

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function getJobs() { return jobs; }
export function useDrawJobs() { return useSyncExternalStore(subscribe, getJobs, getJobs); }

// `run` returns a promise for the result. A second request for a word already being drawn joins the first one.
// Returns {id, promise}; the promise resolves with the result, or with null if the request failed.
export function startJob({ kind, label, run }) {
  const running = jobs.find((j) => j.status === "running" && j.kind === kind && j.label === label);
  if (running) return { id: running.id, promise: running.promise };
  const id = nextId++;
  const promise = Promise.resolve()
    .then(run)
    .then((result) => { patch(id, { status: result === false || !result || result.error ? "error" : "done", result }); return result; })
    .catch(() => { patch(id, { status: "error", result: null }); return null; });
  jobs.push({ id, kind, label, status: "running", startedAt: Date.now(), background: false, result: null, promise });
  emit();
  return { id, promise };
}

// The teacher left the waiting card: from now on the job is announced by a pill, then a toast.
export function sendToBackground(id) { patch(id, { background: true }); }
// Done with the job (its result was used, or its toast was closed).
export function finishJob(id) { jobs = jobs.filter((j) => j.id !== id); emit(); }
