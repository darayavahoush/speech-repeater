import { useState, useEffect } from "react";
import { CHARACTERS } from "../assets/characters";
import { LANGUAGES } from "../utils/i18n";
import { getTheme } from "../utils/themes";
import manasLogo from "../assets/images/manas-learning.webp";
import VaakifyMark from "./VaakifyMark";
import AboutSection from "./AboutSection";
import { SoundWave } from "./AuthAside";
import "../auth.css";
import { API_BASE } from "../utils/config";

const RAINBOW_GRADIENT = "linear-gradient(160deg, #FDEDEA 0%, #FDF3DD 30%, #FBFAE0 55%, #E9F6EA 75%, #E2F5F2 100%)";
const BACKEND_URL = API_BASE;

const DEMO_WORDS = { english: "ball", hindi: "गेंद", kannada: "ಚೆಂಡು" };

const SpeakerIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a9 9 0 0 1 0 12"/></svg>
);

function SoundsVisual() {
  const tile = (txt, hot) => <span className={"ft-tile" + (hot ? " hot" : "")}>{txt}</span>;
  return (
    <div className="ft-visual" style={{ background: "#E4EEF8", flexDirection: "column" }} aria-hidden="true">
      <div style={{ display: "flex", gap: "8px" }}>{tile("b")}{tile("aw", true)}{tile("l")}</div>
      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>{tile("त")}<span style={{ color: "#5B9BD5", fontWeight: 800, fontSize: "1.3rem" }}>≠</span>{tile("ट")}</div>
    </div>
  );
}

function LanguagesVisual() {
  const bubble = (txt, i) => <span className="ft-bubble" style={{ marginLeft: i * 14 }}>{txt}</span>;
  return (
    <div className="ft-visual" style={{ background: "#EFE4F7", gap: "16px" }} aria-hidden="true">
      <img src={CHARACTERS.ZARA.image} alt="" width="104" height="104" loading="lazy" style={{ objectFit: "contain" }} />
      <div style={{ display: "flex", flexDirection: "column", gap: "8px", alignItems: "flex-start" }}>
        {bubble("Hello", 0)}{bubble("नमस्ते", 1)}{bubble("ನಮಸ್ಕಾರ", 2)}
      </div>
    </div>
  );
}

function AdaptiveVisual() {
  const heights = [26, 38, 52, 68, 86];
  return (
    <div className="ft-visual" style={{ background: "#E3F2E6", alignItems: "flex-end", paddingBottom: "22px" }} aria-hidden="true">
      <div style={{ display: "flex", alignItems: "flex-end", gap: "10px", height: "96px" }}>
        {heights.map((h, i) => (
          <span key={i} style={{ width: "26px", height: `${h}px`, borderRadius: "8px 8px 4px 4px", background: i === heights.length - 1 ? "#4FA862" : "#A9D6B2" }} />
        ))}
      </div>
    </div>
  );
}

const FEATURES = [
  { Visual: SoundsVisual, title: "Hears the exact sound, not just the word", body: "Vaakify checks each sound, including tricky pairs like त/ट and क/ख that general speech tools mix up." },
  { Visual: LanguagesVisual, title: "English, Hindi or Kannada, same companion", body: "The same character voice in every language, so switching never feels like starting over." },
  { Visual: AdaptiveVisual, title: "Feedback that adapts, not just a score", body: "Pitch, loudness and pacing shape every attempt, with extra practice for the sounds that need it most." },
];

const STEPS = [
  { title: "Pick a friend", body: "Choose a character companion with a personality and voice all their own." },
  { title: "Listen together", body: "Hear the word — slow it down as many times as needed." },
  { title: "Try it yourself", body: "Record the word and get feedback right away." },
  { title: "See real progress", body: "Tricky sounds get extra practice, automatically." },
];

export default function Homepage({ onSignIn, onGetStarted, onSeePlans, onSeePrivacy, onSeeTerms }) {
  const [demoCharacter, setDemoCharacter] = useState("BOLT");
  const [demoLanguage, setDemoLanguage] = useState("english");
  const [demoPlaying, setDemoPlaying] = useState(false);
  const [demoError, setDemoError] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  useEffect(() => {
    if (!demoOpen) return;
    const onKey = (e) => { if (e.key === "Escape") setDemoOpen(false); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [demoOpen]);

  const openDemo = () => { setDemoOpen(true); playDemoWord(); };

  const playDemoWord = async () => {
    setDemoPlaying(true);
    setDemoError(false);
    try {
      const form = new FormData();
      form.append("word", DEMO_WORDS[demoLanguage]);
      form.append("speed", "1.0");
      form.append("language", demoLanguage);
      form.append("character", demoCharacter);
      const res = await fetch(`${BACKEND_URL}/speak/word`, { method: "POST", body: form });
      if (!res.ok) throw new Error("bad response");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.play();
      audio.onended = () => setDemoPlaying(false);
    } catch {
      setDemoPlaying(false);
      setDemoError(true);
    }
  };

  const demoChar = CHARACTERS[demoCharacter];
  const demoTheme = getTheme(demoCharacter, false);

  return (
    <div style={{ minHeight: "100vh", background: RAINBOW_GRADIENT, fontFamily: "Nunito, sans-serif" }}>

      <header className="hp-hero">
        <nav className="hp-nav">
          <div className="hp-brand">
            <VaakifyMark size={56} />
            <span className="hp-brand-name">Vaakify</span>
            <span className="hp-brand-sep" aria-hidden="true" />
            <a className="hp-parent" href="https://manaslearning.com" target="_blank" rel="noopener" aria-label="A Manas Learning initiative">
              <img src={manasLogo} alt="Manas Learning" />
              <span>A Manas Learning<br />initiative</span>
            </a>
          </div>
          <div className="hp-nav-actions" style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "nowrap", minWidth: 0 }}>
            {onSeePlans && <button onClick={onSeePlans} className="btn-outline-light sm">Pricing</button>}
            <button onClick={onSignIn} className="btn-outline-light sm">Sign in</button>
            <button onClick={onGetStarted} className="btn-gold sm">Start free trial</button>
          </div>
        </nav>

        <div className="hp-hero-grid">
          <div>
            <h1 className="hp-h1">Say it again, with someone in your corner.</h1>
            <p className="hp-sub">
              An animated practice buddy, real speech-therapy science underneath, and a little companion who never runs out of patience.
            </p>
            <div style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
              <button onClick={onGetStarted} className="btn-gold">Start free trial</button>
              <a href="#try-it" className="btn-ghost">Try it live</a>
            </div>
            <div className="hp-langs" aria-label="Available languages">
              {LANGUAGES.map((l) => <span key={l.code}>{l.native}</span>)}
            </div>
          </div>
          <div className="hp-stage">
            <span className="hp-ring" aria-hidden="true" />
            <SoundWave className="hp-wave" />
            <div className="cast">
              <img className="cast-s" src={CHARACTERS.ZARA.image} alt={CHARACTERS.ZARA.name} />
              <img className="cast-c" src={CHARACTERS.BOLT.image} alt={CHARACTERS.BOLT.name} />
              <img className="cast-s" src={CHARACTERS.BEEP.image} alt={CHARACTERS.BEEP.name} />
            </div>
          </div>
        </div>
      </header>

      {/* Features */}
      <section style={{ maxWidth: "1100px", margin: "0 auto", padding: "clamp(48px, 10vw, 80px) clamp(18px, 5vw, 32px)" }}>
        <h2 className="hp-h2">Practice that actually listens</h2>
        <div className="ft-grid">
          {FEATURES.map(({ Visual, title, body }) => (
            <article key={title} className="ft-card">
              <Visual />
              <div className="ft-body">
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Live demo */}
      <section id="try-it" style={{ maxWidth: "1100px", margin: "0 auto", padding: "0 clamp(18px, 5vw, 32px) clamp(48px, 10vw, 80px)" }}>
        <h2 className="hp-h2" style={{ marginBottom: "10px" }}>Hear it for yourself</h2>
        <p className="hp-lede">Pick a friend and a language. No sign-up needed.</p>

        <div className="demo-card">
          <div className="demo-stage" style={{ background: `linear-gradient(165deg, ${demoTheme.accent}55, ${demoTheme.card})` }}>
            <img src={demoChar.image} alt={demoChar.name} width="180" height="180" />
            <p className="demo-word">{DEMO_WORDS[demoLanguage]}</p>
          </div>
          <div className="demo-controls">
            <p className="demo-label">Choose a friend</p>
            <div className="demo-friends">
              {Object.values(CHARACTERS).map((c) => {
                const on = c.id === demoCharacter;
                const ct = getTheme(c.id, false);
                return (
                  <button key={c.id} onClick={() => setDemoCharacter(c.id)} aria-pressed={on}
                    style={{ background: on ? ct.card : "transparent", borderColor: on ? ct.accent : "rgba(0,0,0,0.08)" }}>
                    <img src={c.image} alt="" width="56" height="56" loading="lazy" />
                    <span>{c.name}</span>
                  </button>
                );
              })}
            </div>
            <p className="demo-label">Choose a language</p>
            <div className="demo-langs">
              {LANGUAGES.map((lang) => (
                <button key={lang.code} onClick={() => setDemoLanguage(lang.code)} aria-pressed={lang.code === demoLanguage}
                  style={{ background: lang.code === demoLanguage ? "#B4532D" : "rgba(0,0,0,0.05)", color: lang.code === demoLanguage ? "#fff" : "#3A2E2C" }}>
                  {lang.native}
                </button>
              ))}
            </div>
            <button className="demo-play" onClick={openDemo}>
              <SpeakerIcon /> {`Practise with ${demoChar.name}`}
            </button>
            {demoError && (
              <p style={{ color: "#C0392B", fontSize: "0.85rem", fontFamily: "Nunito, sans-serif", fontWeight: 600, textAlign: "center", margin: 0 }}>
                Couldn't reach the demo right now. Try again in a moment.
              </p>
            )}
          </div>
        </div>
      </section>


      {demoOpen && (
        <div className="demo-modal-back" onClick={() => setDemoOpen(false)} role="presentation">
          <div className="demo-modal" role="dialog" aria-modal="true" aria-label={`${demoChar.name} says ${DEMO_WORDS[demoLanguage]}`}
            onClick={(e) => e.stopPropagation()}
            style={{ background: `linear-gradient(165deg, ${demoTheme.accent}66 0%, ${demoTheme.card} 55%, #fff 100%)`, borderColor: `${demoTheme.accent}99` }}>
            <button className="demo-modal-x" onClick={() => setDemoOpen(false)} aria-label="Close">×</button>
            <div className="demo-modal-scene">
              <img className="demo-modal-char" src={demoChar.image} alt={demoChar.name} />
              <div className="demo-modal-ball">
                <img src="/pictograms/2269.png" alt="ball" />
              </div>
            </div>
            <p className="demo-modal-word">{DEMO_WORDS[demoLanguage]}</p>
            <button className="demo-play" onClick={playDemoWord} disabled={demoPlaying} style={{ width: "100%" }}>
              <SpeakerIcon /> {demoPlaying ? "Playing..." : `Hear ${demoChar.name} again`}
            </button>
            {demoError && <p className="demo-modal-err">Couldn't reach the demo right now. Try again in a moment.</p>}
            <button className="demo-modal-cta" onClick={onGetStarted}>Start free trial to practise it yourself</button>
          </div>
        </div>
      )}

      {/* How it works */}
      <section id="how-it-works" style={{ maxWidth: "1100px", margin: "0 auto", padding: "clamp(24px, 6vw, 40px) clamp(18px, 5vw, 32px) clamp(48px, 10vw, 80px)" }}>
        <h2 style={{
          fontFamily: "Fraunces, serif", fontWeight: 600, fontSize: "clamp(1.7rem, 4.5vw, 2.4rem)", color: "#2A211D",
          textAlign: "center", margin: "0 0 48px 0",
        }}>
          How it works
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "20px" }}>
          {STEPS.map((step, i) => (
            <div key={step.title} style={{ textAlign: "center", padding: "0 12px" }}>
              <div style={{
                width: "44px", height: "44px", borderRadius: "50%", background: "#E8825A",
                color: "#fff", display: "flex", alignItems: "center", justifyContent: "center",
                fontFamily: "Nunito, sans-serif", fontWeight: 800, fontSize: "1.1rem",
                margin: "0 auto 14px",
              }}>
                {i + 1}
              </div>
              <h4 style={{ fontFamily: "Nunito, sans-serif", fontWeight: 800, fontSize: "1rem", color: "#2A211D", margin: "0 0 6px 0" }}>
                {step.title}
              </h4>
              <p style={{ fontFamily: "Nunito, sans-serif", fontSize: "0.85rem", color: "#777", lineHeight: 1.5, margin: 0 }}>
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Meet the characters */}
      <section style={{ maxWidth: "1100px", margin: "0 auto", padding: "clamp(24px, 6vw, 40px) clamp(18px, 5vw, 32px) clamp(48px, 10vw, 80px)" }}>
        <h2 className="hp-h2" style={{ marginBottom: "10px" }}>Meet the practice buddies</h2>
        <p className="hp-lede">Every child picks their own and keeps them across every language.</p>
        <div className="buddy-grid">
          {Object.values(CHARACTERS).map((char) => {
            const ct = getTheme(char.id, false);
            return (
              <div key={char.id} className="buddy-card" style={{ background: `linear-gradient(170deg, ${ct.accent}33 0%, ${ct.card} 60%, #fff 130%)`, borderColor: `${ct.accent}55` }}>
                <img src={char.image} alt={char.name} width="150" height="150" loading="lazy" />
                <p className="buddy-name" style={{ color: ct.text }}>{char.name}</p>
                <p className="buddy-tag" style={{ color: ct.sub }}>{char.tagline}</p>
              </div>
            );
          })}
        </div>
      </section>

      <AboutSection />

      {/* CTA band */}
      <section style={{ background: "radial-gradient(600px 300px at 50% 0%, rgba(217,178,106,0.18), transparent 70%), linear-gradient(170deg, #2D1D18, #1D1411)", padding: "clamp(48px, 9vw, 80px) clamp(18px, 5vw, 32px)", textAlign: "center" }}>
        <h2 style={{ fontFamily: "Fraunces, serif", fontWeight: 600, fontSize: "clamp(1.7rem, 4.5vw, 2.4rem)", color: "#FBF1DF", margin: "0 0 12px 0" }}>
          Ready to help your child find their voice?
        </h2>
        <p style={{ fontFamily: "Nunito, sans-serif", color: "#D9C6B2", fontSize: "1.05rem", margin: "0 0 28px 0" }}>
          Start a free 7-day trial. No card required to try it out.
        </p>
        <button onClick={onGetStarted} className="btn-gold">Start free trial</button>
      </section>

      {/* Footer */}
      <footer style={{
        maxWidth: "1100px", margin: "0 auto", padding: "32px",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        flexWrap: "wrap", gap: "12px",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <VaakifyMark size={28} />
            <span style={{ fontFamily: "Nunito, sans-serif", fontWeight: 700, fontSize: "0.95rem", color: "#3A2E2C" }}>Vaakify</span>
          </div>
          <a className="hp-foot-parent" href="https://manaslearning.com" target="_blank" rel="noopener">
            <span>A Manas Learning initiative</span>
            <img src={manasLogo} alt="Manas Learning" />
          </a>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "18px", flexWrap: "wrap" }}>
          {onSeePrivacy && (
            <a href="/privacy" onClick={(e) => { e.preventDefault(); onSeePrivacy(); }} style={{ color: "#999", fontFamily: "Nunito, sans-serif", fontSize: "0.8rem", textDecoration: "underline" }}>Privacy Policy</a>
          )}
          {onSeeTerms && (
            <a href="/terms" onClick={(e) => { e.preventDefault(); onSeeTerms(); }} style={{ color: "#999", fontFamily: "Nunito, sans-serif", fontSize: "0.8rem", textDecoration: "underline" }}>Terms of Service</a>
          )}
          <p style={{ fontFamily: "Nunito, sans-serif", fontSize: "0.8rem", color: "#999", margin: 0 }}>
            © {new Date().getFullYear()} Vaakify. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
