import { audioFileName } from "../hooks/useAudio";
import { uiLang } from "./i18n";
import { API_BASE } from "./config";
import { getSession, getLastActive } from "./accounts";
const BASE_URL = API_BASE;

// Scoring requests carry the session token; the server enforces the paywall.
export async function scoringFetch(url, options = {}) {
  const token = getSession(getLastActive());
  const res = await fetch(url, { ...options, headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (res.status === 401 || res.status === 402 || res.status === 403) {
    window.dispatchEvent(new CustomEvent("vaakify:access", { detail: res.status }));
    throw new Error(`access denied: ${res.status}`);
  }
  return res;
}

// Like scoringFetch, but it hands back the response instead of throwing, so callers keep reading the JSON they
// always did. A 401/402/403 still opens the sign-in, paywall or consent screen through the same event.
async function signedFetch(url, options = {}) {
  const token = getSession(getLastActive());
  const res = await fetch(url, { ...options, headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (res.status === 401 || res.status === 402 || res.status === 403) {
    window.dispatchEvent(new CustomEvent("vaakify:access", { detail: res.status }));
  }
  return res;
}

// Calls that need the signed-in account (progress) carry that account's session token.
// Unlike scoringFetch, a refusal here is just "no data": it does not pop the paywall or sign-in screen.
export function authFetch(url, accountId, options = {}) {
  const token = getSession(accountId);
  return fetch(url, { ...options, headers: { ...(options.headers || {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
}

export async function inputWord({ text, audio, character = "BOLT", language = "english", mood = "instruction", curated = false, redraw = false, hint = "" }) {
  const form = new FormData();
  if (text) form.append("text", text);
  if (audio) {
    // Convert blob to wav file for backend
    form.append("audio", audio, audioFileName(audio));
  }
  form.append("character", character);
  form.append("language", language);
  form.append("mood", mood);
  if (curated) form.append("curated", "1");
  if (redraw) form.append("redraw", "1");
  if (redraw && hint) form.append("hint", hint);

  const res = await signedFetch(`${BASE_URL}/input-word`, { method: "POST", body: form });
  return res.json();
}

// Asks, before the slow part, whether a new picture will be drawn for this word or sentence. Any failure means "no".
export async function pictureWillDraw({ text, language = "english", curated = false }) {
  try {
    const form = new FormData();
    form.append("text", text);
    form.append("language", language);
    if (curated) form.append("curated", "1");
    const res = await signedFetch(`${BASE_URL}/picture-plan`, { method: "POST", body: form });
    const data = await res.json();
    return !!data?.will_draw;
  } catch {
    return false;
  }
}

export async function evaluateAttempt({ audio, targetWord, character, language, condition, attemptNumber, sessionId, childId, attemptHistory }) {
  const form = new FormData();
  form.append("audio", audio, audioFileName(audio));
  form.append("target_word", targetWord);
  form.append("character", character || "BOLT");
  form.append("language", language || "english");
  form.append("ui_language", uiLang(language || "english"));
  form.append("condition", condition || "autism");
  form.append("attempt_number", attemptNumber || 1);
  if (sessionId) form.append("session_id", sessionId);
  if (childId) form.append("child_id", childId);
  form.append("attempt_history", JSON.stringify(attemptHistory || []));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);
  try {
    const res = await scoringFetch(`${BASE_URL}/evaluate`, { method: "POST", body: form, signal: controller.signal });
    if (!res.ok) throw new Error(`evaluate failed: ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function getPhonemeCard(phoneme) {
  const res = await fetch(`${BASE_URL}/phoneme-card/${phoneme}`);
  return res.json();
}

export async function getCharacters() {
  const res = await fetch(`${BASE_URL}/characters`);
  return res.json();
}

export async function translateWord(text, targetLanguage) {
  const form = new FormData();
  form.append("text", text);
  form.append("target_language", targetLanguage);

  const res = await fetch(`${BASE_URL}/translate`, { method: "POST", body: form });
  return res.json();
}

export async function playbackCompare({ childAudio, targetWord, character, language }) {
  const form = new FormData();
  form.append("child_audio", childAudio, "recording.wav");
  form.append("target_word", targetWord);
  form.append("character", character || "BOLT");
  form.append("language", language || "english");

  const res = await fetch(`${BASE_URL}/playback-compare`, { method: "POST", body: form });
  return res.json();
}

export function base64ToBlob(base64, mime = "audio/wav") {
  const bytes = atob(base64);
  const arr = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

export function playBase64Audio(base64) {
  const blob = base64ToBlob(base64);
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  audio.play();
  return audio;
}

export async function evaluateSentence({ audio, targetWord, character, language, childId }) {
  const form = new FormData();
  form.append("audio", audio, audioFileName(audio, "attempt"));
  form.append("target_word", targetWord);
  form.append("character", character || "BOLT");
  form.append("language", language || "english");
  if (childId) form.append("child_id", childId);
  const res = await scoringFetch(`${BASE_URL}/evaluate-sentence`, { method: "POST", body: form });
  if (!res.ok) throw new Error(`evaluate failed: ${res.status}`);
  return res.json();
}
