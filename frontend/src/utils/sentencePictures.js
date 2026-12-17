// Finds a self-hosted ARASAAC pictogram for each content word of a sentence,
// so "the dog is running" shows a dog + a running figure with no network call.
import pictogramMap from "./pictogramMap.json";

const LOOKUP = {};
for (const [key, id] of Object.entries(pictogramMap)) {
  const w = key.split(":")[1];
  if (!(w in LOOKUP)) LOOKUP[w] = id;
}

const SKIP = new Set([
  "the", "a", "an", "is", "are", "am", "was", "were", "be", "to", "of", "in", "on", "at", "and", "it",
  "this", "that", "my", "your", "his", "her", "its", "i", "you", "he", "she", "we", "they", "me", "can", "has", "have",
]);

function candidates(w) {
  const c = [w];
  if (w.endsWith("ing") && w.length > 4) {
    const b = w.slice(0, -3);
    c.push(b, b + "e");
    if (b.length > 2 && b.at(-1) === b.at(-2)) c.push(b.slice(0, -1));
  }
  if (w.endsWith("ies")) c.push(w.slice(0, -3) + "y");
  if (w.endsWith("es")) c.push(w.slice(0, -2));
  if (w.endsWith("s")) c.push(w.slice(0, -1));
  if (w.endsWith("ed")) c.push(w.slice(0, -2), w.slice(0, -1));
  return c;
}

export function pictureFor(word) {
  const w = String(word || "").toLowerCase().replace(/[^a-z']/g, "");
  if (!w) return null;
  for (const cand of candidates(w)) if (LOOKUP[cand]) return LOOKUP[cand];
  return null;
}

// -> [{ word, id }] in sentence order, no repeats, max 4
export function sentencePictures(text, max = 4) {
  const seen = new Set();
  const out = [];
  for (const raw of String(text || "").toLowerCase().split(/\s+/)) {
    const w = raw.replace(/[^a-z']/g, "");
    if (!w || SKIP.has(w)) continue;
    const id = pictureFor(w);
    if (id && !seen.has(id)) { seen.add(id); out.push({ word: w, id }); }
    if (out.length >= max) break;
  }
  return out;
}
