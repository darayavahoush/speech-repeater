import { useState, useRef, useCallback, useEffect } from "react";

// Chrome/Firefox/Android record webm or ogg; Safari (iPhone/iPad/Mac) records mp4.
// Ask the browser what it supports instead of assuming, and label the blob truthfully.
const CANDIDATES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"];
function pickMimeType() {
  if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) return "";
  return CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m)) || "";
}

// File name that matches what is really inside the blob.
export function audioFileName(blob, base = "recording") {
  const type = (blob?.type || "").toLowerCase();
  const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : type.includes("wav") ? "wav" : "webm";
  return `${base}.${ext}`;
}

// micError is one of: null | "denied" | "none" | "busy" | "unsupported" | "failed"
function classify(err) {
  const name = err?.name || "";
  if (name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError") return "denied";
  if (name === "NotFoundError" || name === "DevicesNotFoundError" || name === "OverconstrainedError") return "none";
  if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError") return "busy";
  return "failed";
}

export function useAudio() {
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [micError, setMicError] = useState(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const urlRef = useRef(null);
  const aliveRef = useRef(true);
  const startingRef = useRef(false);

  const releaseStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const dropUrl = () => {
    if (urlRef.current) { URL.revokeObjectURL(urlRef.current); urlRef.current = null; }
  };

  // Leaving the screen mid-recording must switch the microphone off (the browser's red dot).
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      const rec = mediaRecorderRef.current;
      if (rec) { rec.ondataavailable = null; rec.onstop = null; try { if (rec.state !== "inactive") rec.stop(); } catch { /* already stopped */ } }
      mediaRecorderRef.current = null;
      releaseStream();
      dropUrl();
    };
  }, []);

  // Resolves true if recording started, false if not (and sets micError), so callers can recover.
  const startRecording = useCallback(async () => {
    if (startingRef.current || mediaRecorderRef.current?.state === "recording") return false;
    startingRef.current = true;
    setMicError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        setMicError("unsupported");
        return false;
      }
      // Record the voice as it is. Boosting and compressing it here smeared the
      // bursts and breath that separate क/ख and त/थ. Noise suppression does too.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true },
      });
      if (!aliveRef.current) { stream.getTracks().forEach((t) => t.stop()); return false; }
      streamRef.current = stream;

      const mimeType = pickMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunksRef.current.push(e.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mimeType || "audio/webm" });
        releaseStream();
        if (!aliveRef.current) return;
        dropUrl();
        urlRef.current = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setAudioUrl(urlRef.current);
      };
      // The device vanished mid-recording (unplugged headset, permission revoked).
      recorder.onerror = () => {
        releaseStream();
        if (!aliveRef.current) return;
        setIsRecording(false);
        setMicError("failed");
      };
      stream.getAudioTracks().forEach((tr) => { tr.onended = () => { if (recorder.state === "recording") recorder.stop(); }; });

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      return true;
    } catch (err) {
      console.error("Mic error:", err);
      releaseStream();
      if (aliveRef.current) { setIsRecording(false); setMicError(classify(err)); }
      return false;
    } finally {
      startingRef.current = false;
    }
  }, []);

  const stopRecording = useCallback(() => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state === "recording") {
      rec.stop();
      setIsRecording(false);
    }
  }, []);

  const reset = useCallback(() => {
    dropUrl();
    setAudioBlob(null);
    setAudioUrl(null);
    setIsRecording(false);
    setMicError(null);
  }, []);

  const clearMicError = useCallback(() => setMicError(null), []);

  return { isRecording, audioBlob, audioUrl, micError, clearMicError, startRecording, stopRecording, reset };
}
