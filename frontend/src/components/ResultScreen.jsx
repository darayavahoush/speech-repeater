import { useEffect, useRef, useState } from "react";
import { CHARACTERS } from "../assets/characters";
import CharacterBackdrop from "./CharacterBackdrop";
import { playBase64Audio } from "../utils/api";
import { t, uiLang } from "../utils/i18n";
import { friendlyPhoneme } from "../utils/phonemeMap";
import { displayPhoneme } from "../utils/phonemeMapIndic";
import { getTheme, getSurface } from "../utils/themes";
import { API_BASE } from "../utils/config";
import { calmNow } from "../utils/calm";

export default function ResultScreen({ character, language = "english", result, onRetry, onNextWord, onDrill, childAudioUrl, darkMode }) {
  const char = CHARACTERS[character];
  const th = getTheme(character, darkMode);
  const score = result?.composite_score ?? 0;
  const matches = result?.phoneme_scores?.matches ?? [];
  const encouragement = result?.encouragement ?? {};
  const acousticTips = result?.acoustic_tips ?? [];
  const [playingChar, setPlayingChar] = useState(false);
  const [playingChild, setPlayingChild] = useState(false);
  const wrongPhonemes = score < 80 ? [...new Set(matches.filter((m) => !m.correct).map((m) => m.expected))] : [];
  const cardFor = usePhonemeCards(wrongPhonemes, language);
  const [slide, setSlide] = useState(0);
  const slideCount = 1 + wrongPhonemes.length;
  const goSlide = (n) => setSlide(((n % slideCount) + slideCount) % slideCount);
  const touchX = useRef(null);

  useEffect(() => { document.body.style.background = th.bg; document.body.style.transition = "background 0.5s ease"; }, [th.bg]);

  const scoreColor = score >= 80 ? "#4CAF7D" : score >= 60 ? "#E8A020" : "#E05555";
  const scoreBg = score >= 80 ? "#E8F7EE" : score >= 60 ? "#FDF3E0" : "#FDEAEA";
  const scoreLabel = score >= 80 ? t(language, "excellent") : score >= 60 ? t(language, "goodEffort") : t(language, "keepTrying");

  useEffect(() => {
    if (result?.character_response_audio) {
      setTimeout(() => {
        setPlayingChar(true);
        const audio = playBase64Audio(result.character_response_audio);
        audio.onended = () => setPlayingChar(false);
      }, 400);
    }
  }, []);

  const playChildAudio = () => {
    if (!childAudioUrl) return;
    setPlayingChild(true);
    const audio = new Audio(childAudioUrl);
    audio.play();
    audio.onended = () => setPlayingChild(false);
  };

  const playCharAudio = () => {
    if (!result?.character_response_audio) return;
    setPlayingChar(true);
    const audio = playBase64Audio(result.character_response_audio);
    audio.onended = () => setPlayingChar(false);
  };

  const stars = score >= 90 ? 3 : score >= 70 ? 2 : 1;
  const shown = useCountUp(Math.round(score));
  const RING = 2 * Math.PI * 46;
  const surface = getSurface(darkMode, 0.8);
  const card = { background: surface, border: `1.5px solid ${th.accent}33`, borderRadius: "20px", padding: "16px", boxShadow: `0 4px 20px ${th.accent}15` };
  const label = { color: th.sub, fontSize: "0.8rem", letterSpacing: "0.12em", margin: 0, fontWeight: 600, textTransform: language === "english" ? "uppercase" : "none" };
  const confetti = [th.accent, "#F3D27A", "#E8825A", "#7FD1AE", "#8EC5FF"];

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", padding: "12px 14px", position: "relative" }}>
      <CharacterBackdrop character={character || "BOLT"} />
      {score >= 80 && (
        <div className="rs-confetti" aria-hidden="true">
          {Array.from({ length: 26 }, (_, i) => (
            <i key={i} style={{ position: "absolute", top: 0, left: `${(i * 37) % 100}%`, width: i % 3 ? 9 : 13, height: i % 3 ? 14 : 9, borderRadius: i % 2 ? 2 : 7, background: confetti[i % confetti.length], animation: `confettiFall ${3.2 + (i % 5) * 0.5}s linear ${(i % 7) * 0.3}s 3 both` }} />
          ))}
        </div>
      )}
      <div className="result-layout rs2">

        <section className="rs-hero fx-spot fx-in" style={{ background: `linear-gradient(165deg, ${th.accent}38 0%, ${th.card} 55%, ${th.bg} 100%)`, borderColor: `${th.accent}66`, boxShadow: `0 10px 32px ${th.accent}26` }} onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }} onTouchEnd={(e) => { if (touchX.current == null || slideCount < 2) return; const dx = e.changedTouches[0].clientX - touchX.current; touchX.current = null; if (Math.abs(dx) > 50) goSlide(slide + (dx < 0 ? 1 : -1)); }}>
          <div className="rs-slides">
            <div className="rs-slide" data-on={slide === 0 ? "" : undefined} aria-hidden={slide !== 0}>
              <p className="rs-says" style={{ color: th.sub }}>{t(language, "characterSays", char.name)}</p>
              <div className="rs-stage">
                <div className="rs-glow" style={{ background: th.accent }} />
                <span className="rs-spark" style={{ left: "18%", top: "10%", color: th.accent }}>✦</span>
                <span className="rs-spark" style={{ right: "16%", top: "22%", color: "#F3D27A", animationDelay: "-0.8s" }}>✦</span>
                <span className="rs-spark" style={{ left: "24%", bottom: "14%", color: "#F3D27A", animationDelay: "-1.4s" }}>✧</span>
                <span className="rs-spark" style={{ right: "22%", bottom: "8%", color: th.accent, animationDelay: "-0.3s" }}>✧</span>
                <img className="rs-char clickable" src={char.image} alt={char.name} title={char.name} onClick={playCharAudio} />
              </div>
              <div className="rs-stars" role="img" aria-label={`${stars} / 3`}>
                {[0, 1, 2].map((i) => <span key={i} className={`rs-star${i < stars ? "" : " off"}`} style={{ "--d": i }}>⭐</span>)}
              </div>
              <p className="rs-msg" style={{ color: th.text }}>{encouragement.message}</p>
            </div>
            {wrongPhonemes.map((ph, i) => (
              <FixSlide key={ph} ph={ph} card={cardFor(ph)} th={th} language={language} on={slide === i + 1} />
            ))}
          </div>
          {slideCount > 1 && (
            <>
              <button type="button" className="rs-arrow rs-arrow-l" onClick={() => goSlide(slide - 1)} aria-label={t(language, "prevSlide")} style={{ color: th.ink, borderColor: `${th.accent}66`, background: `${th.accent}22` }}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
              <button type="button" className="rs-arrow rs-arrow-r" onClick={() => goSlide(slide + 1)} aria-label={t(language, "nextSlide")} style={{ color: th.ink, borderColor: `${th.accent}66`, background: `${th.accent}22` }}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
              <div className="rs-dots" role="tablist">
                {Array.from({ length: slideCount }, (_, i) => (
                  <button key={i} type="button" role="tab" aria-selected={slide === i} aria-label={`${i + 1} / ${slideCount}`} onClick={() => goSlide(i)} style={{ background: slide === i ? th.accent : `${th.accent}44` }} />
                ))}
              </div>
            </>
          )}
        </section>

        <div className="result-col rs-left">
          <div className="fx-spot fx-lift fx-in" style={{ ...card, "--d": 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", marginBottom: "18px" }}>
              <div className="rs-ring" role="img" aria-label={`${Math.round(score)}%`}>
                <svg viewBox="0 0 112 112" aria-hidden="true">
                  <circle cx="56" cy="56" r="46" fill="none" stroke={`${th.accent}26`} strokeWidth="9" />
                  <circle cx="56" cy="56" r="46" fill="none" stroke={scoreColor} strokeWidth="9" strokeLinecap="round" strokeDasharray={RING} strokeDashoffset={RING * (1 - shown / 100)} />
                </svg>
                <b style={{ color: scoreColor }}>{shown}<small>%</small></b>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ ...label, margin: "0 0 8px 0" }}>{t(language, "overallScore")}</p>
                <div className="rs-chip" style={{ display: "inline-block", background: scoreBg, borderRadius: "14px", padding: "10px 16px" }}>
                  <p style={{ color: scoreColor, fontSize: "0.95rem", fontWeight: 800, margin: 0, fontFamily: "Nunito, sans-serif" }}>{scoreLabel}</p>
                </div>
              </div>
            </div>

            <p style={{ ...label, margin: "0 0 10px 0" }}>{t(language, "phonemeBreakdown")}</p>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "16px" }}>
              {matches.map((m, i) => (
                <div key={i} className="rs-ph clickable" style={{ "--d": i, background: m.correct ? "#E8F7EE" : "#FDEAEA", border: `1.5px solid ${m.correct ? "#4CAF7D44" : "#E0555544"}`, borderRadius: "12px", padding: "8px 12px", textAlign: "center", minWidth: "52px" }}>
                  <p style={{ fontFamily: "Nunito, sans-serif", fontSize: "1.05rem", color: m.correct ? "#1F7A4D" : "#B42323", margin: 0, fontWeight: 800 }}><span aria-label={m.correct ? "correct" : "needs practice"}>{m.correct ? "✓ " : "✗ "}</span>{language === "english" ? friendlyPhoneme(m.expected) : (displayPhoneme(m.expected, language)?.label || m.expected)}</p>
                  <p style={{ fontFamily: "JetBrains Mono, monospace", fontSize: "0.8rem", color: "#5A4A42", margin: "2px 0 0 0" }}>/{m.expected}/</p>
                  {!m.correct && <p style={{ fontFamily: "Nunito, sans-serif", fontSize: "0.8rem", color: "#B42323", margin: "2px 0 0 0" }}>{t(language, "heardSound")} {m.detected ? (language === "english" ? friendlyPhoneme(m.detected) : displayPhoneme(m.detected, language)?.label) : "—"}</p>}
                </div>
              ))}
            </div>

            <div style={{ borderTop: `1px solid ${th.accent}22`, paddingTop: "14px" }}>
              <p style={{ ...label, margin: "0 0 4px 0" }}>{t(language, "heard")}</p>
              <p style={{ fontFamily: "Nunito, sans-serif", color: th.text, fontSize: "1.05rem", margin: 0, fontWeight: 700 }}>"{result?.transcript}"</p>
            </div>
          </div>

          <div className="fx-spot fx-lift fx-in" style={{ ...card, "--d": 2 }}>
            <p style={{ ...label, margin: "0 0 12px 0" }}>{t(language, "compareVoices")}</p>
            <div style={{ display: "flex", gap: "10px" }}>
              <button className="fx-pop" onClick={playChildAudio} disabled={playingChild || !childAudioUrl} style={{ flex: 1, background: "transparent", border: `1.5px solid ${th.accent}44`, borderRadius: "12px", padding: "14px", color: th.sub, fontSize: "0.9rem", cursor: "pointer", fontWeight: 700, fontFamily: "Nunito, sans-serif" }}>
                {playingChild ? "..." : t(language, "yourVoice")}
              </button>
              <button className="fx-pop" onClick={playCharAudio} disabled={playingChar} style={{ flex: 1, background: `${th.accent}14`, border: `1.5px solid ${th.accent}66`, borderRadius: "12px", padding: "14px", color: th.ink, fontSize: "0.9rem", cursor: "pointer", fontWeight: 700, fontFamily: "Nunito, sans-serif" }}>
                {playingChar ? "..." : `🔊 ${char.name}`}
              </button>
            </div>
          </div>
        </div>

        <div className="result-col rs-right">
        {acousticTips.length > 0 && score < 80 && (
          <div className="fx-in" style={{ ...card, "--d": 3 }}>
            <p style={{ ...label, margin: "0 0 10px 0" }}>{t(language, "voiceTips")}</p>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {acousticTips.map((tip, i) => (
                <p key={i} style={{ color: th.text, fontSize: "0.9rem", margin: 0, lineHeight: 1.6, paddingLeft: "12px", borderLeft: `3px solid ${th.accent}` }}>{tip.tip}</p>
              ))}
            </div>
          </div>
        )}


        {result?.feedback && score < 80 && (
          <div className="fx-in" style={{ ...card, "--d": 4 }}>
            <p style={{ ...label, margin: "0 0 8px 0" }}>{t(language, "feedback")}</p>
            <p style={{ color: th.text, fontSize: "0.95rem", margin: 0, lineHeight: 1.6 }}>{result.feedback}</p>
          </div>
        )}

        <div className="rs-actions" style={{ "--bar": th.bg, display: "flex", flexDirection: "column", gap: "10px", marginTop: "4px" }}>
          {encouragement.action === "next_word" && (
            <button id="hint-result-action" className="fx-pop fx-cta" onClick={onNextWord} style={{ "--acc": th.accent, background: th.accent, border: "none", borderRadius: "18px", padding: "18px", fontFamily: "Nunito, sans-serif", fontSize: "1.2rem", fontWeight: 800, color: "#fff", cursor: "pointer", boxShadow: `0 4px 20px ${th.accent}44` }}>
              {t(language, "nextWord")}
            </button>
          )}
          {(encouragement.action === "retry" || encouragement.action === "drill" || encouragement.action === "support") && (
            <>
              <button id="hint-result-action" className="fx-pop fx-cta" onClick={onRetry} style={{ "--acc": th.accent, background: th.accent, border: "none", borderRadius: "18px", padding: "18px", fontFamily: "Nunito, sans-serif", fontSize: "1.2rem", fontWeight: 800, color: "#fff", cursor: "pointer", boxShadow: `0 4px 20px ${th.accent}44` }}>
                {t(language, "tryAgainBtn")}
              </button>
              {result?.drill_sequence?.length > 0 && (
                <button className="fx-pop" onClick={onDrill} style={{ background: surface, border: `1.5px solid ${th.accent}66`, borderRadius: "14px", padding: "14px", color: th.ink, fontSize: "0.95rem", fontWeight: 700, cursor: "pointer", fontFamily: "Nunito, sans-serif" }}>
                  {t(language, "practiseSounds")}
                </button>
              )}
            </>
          )}
          <button className="fx-pop" onClick={onNextWord} style={{ background: "transparent", border: `1.5px solid ${th.accent}44`, borderRadius: "12px", padding: "12px", color: th.sub, fontSize: "0.9rem", cursor: "pointer", fontFamily: "Nunito, sans-serif", fontWeight: 600 }}>
            {t(language, "skipNext")}
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}

// Counts up from 0 so the score feels earned. Jumps straight to the number with reduced motion.
function useCountUp(target, ms = 1000) {
  const [v, setV] = useState(() => (typeof window !== "undefined" && calmNow() ? target : 0));
  useEffect(() => {
    if (calmNow()) return;
    let raf = 0, t0 = 0;
    const step = (now) => {
      if (!t0) t0 = now;
      const p = Math.min(1, (now - t0) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

// Fetches the "how to fix" card (mouth picture and tips) for each sound that went wrong.
function usePhonemeCards(phonemes, language) {
  const [cards, setCards] = useState({});
  const lang = uiLang(language);
  const key = phonemes.join(",");
  useEffect(() => {
    let live = true;
    key.split(",").filter(Boolean).forEach(async (ph) => {
      try {
        const res = await fetch(`${API_BASE}/phoneme-card/${ph}?language=${lang}`);
        const data = await res.json();
        if (live) setCards((prev) => ({ ...prev, [`${lang}:${ph}`]: data }));
      } catch { /* the slide still shows the sound name */ }
    });
    return () => { live = false; };
  }, [key, lang]);
  return (ph) => cards[`${lang}:${ph}`];
}

function FixSlide({ ph, card, th, language, on }) {
  return (
    <div className="rs-slide rs-fix" data-on={on ? "" : undefined} aria-hidden={!on}>
      <p className="rs-says" style={{ color: th.sub, textTransform: language === "english" ? "uppercase" : "none", letterSpacing: "0.12em" }}>{t(language, "howToFix")}</p>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "10px", flexWrap: "wrap" }}>
        <span style={{ fontFamily: "JetBrains Mono, monospace", fontSize: "1.6rem", color: th.ink, fontWeight: 700 }}>/{ph}/</span>
        {card && <span style={{ color: th.text, fontSize: "0.95rem", fontFamily: "Nunito, sans-serif", fontWeight: 700 }}>{card.name}</span>}
      </div>
      {card?.mouth_svg && <div className="rs-mouth" dangerouslySetInnerHTML={{ __html: card.mouth_svg }} />}
      {card?.tip && <p className="rs-fix-tip" style={{ color: th.text, borderLeft: `3px solid ${th.accent}` }}>{card.tip}</p>}
      {card?.tongue && <p className="rs-fix-tip" style={{ color: th.sub, borderLeft: `3px solid ${th.accent}88` }}><span style={{ fontWeight: 700 }}>{t(language, "tongue")}</span>{card.tongue}</p>}
      {card?.example_word && <p style={{ color: th.sub, fontSize: "0.88rem", margin: 0 }}>{t(language, "exampleLabel")} <span style={{ color: th.text, fontFamily: "Nunito, sans-serif", fontWeight: 700 }}>{card.example_word}</span></p>}
    </div>
  );
}
