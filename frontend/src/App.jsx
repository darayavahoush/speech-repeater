import { useState, useEffect, useRef, lazy, Suspense } from "react";
import Splash from "./components/Splash";
import { initMoonCursor, setCursorCharacter } from "./utils/moonCursor";
import Homepage from "./components/Homepage";
const Login = lazy(() => import("./components/Login"));
const Signup = lazy(() => import("./components/Signup"));
const PhoneAuth = lazy(() => import("./components/PhoneAuth"));
const Paywall = lazy(() => import("./components/Paywall"));
const VerifyEmail = lazy(() => import("./components/VerifyEmail"));
const CharacterSelect = lazy(() => import("./components/CharacterSelect"));
const LanguageSelect = lazy(() => import("./components/LanguageSelect"));
const Sidebar = lazy(() => import("./components/Sidebar"));
const Tutorial = lazy(() => import("./components/Tutorial"));
const SpotlightHint = lazy(() => import("./components/SpotlightHint"));
import { getStoredDarkMode, setStoredDarkMode } from "./utils/themes";
const TherapistInput = lazy(() => import("./components/TherapistInput"));
const PracticeScreen = lazy(() => import("./components/PracticeScreen"));
const ResultScreen = lazy(() => import("./components/ResultScreen"));
const SentenceResult = lazy(() => import("./components/SentenceResult"));
const DrillScreen = lazy(() => import("./components/DrillScreen"));
const ProgressScreen = lazy(() => import("./components/ProgressScreen"));
const Settings = lazy(() => import("./components/Settings"));
const LegalPage = lazy(() => import("./components/LegalPage"));
const ConsentScreen = lazy(() => import("./components/ConsentScreen"));
import { inputWord, translateWord, authFetch } from "./utils/api";
import { t as tr, setEnglishInstructions, setShownLanguage } from "./utils/i18n";
import { API_BASE } from "./utils/config";
import WhoIsContinuing from "./components/WhoIsContinuing";
import DrawToasts from "./components/DrawToasts";
const CompleteProfile = lazy(() => import("./components/CompleteProfile"));
const Admin = lazy(() => import("./components/Admin"));
import { getAccounts, rememberAccount, forgetAccount, saveSession, getSession, clearSession, setLastActive, getLastActive, clearLastActive } from "./utils/accounts";

const BACKEND_URL = API_BASE;

const SCREENS = {
  HOMEPAGE: "homepage",
  LOGIN: "login",
  SIGNUP: "signup",
  PHONE_AUTH: "phone_auth",
  VERIFY_EMAIL: "verify_email",
  PAYWALL: "paywall",
  LANGUAGE_SELECT: "language_select",
  CHARACTER_SELECT: "character_select",
  THERAPIST_INPUT: "therapist_input",
  PRACTICE: "practice",
  RESULT: "result",
  DRILL: "drill",
  PROGRESS: "progress",
  SETTINGS: "settings",
  PRIVACY: "privacy",
  TERMS: "terms",
  WHO: "who",
  COMPLETE_PROFILE: "complete_profile",
  CONSENT: "consent",
};

const LEGAL = [SCREENS.PRIVACY, SCREENS.TERMS];

function AppInner() {
  const [screen, setScreen] = useState(() => {
    const path = window.location.pathname.replace(/\/+$/, "");
    if (path === "/privacy") return SCREENS.PRIVACY;
    if (path === "/terms") return SCREENS.TERMS;
    return SCREENS.HOMEPAGE;
  });
  const [prefillEmail, setPrefillEmail] = useState("");
  const [childId, setChildId] = useState(null);
  const [childName, setChildName] = useState(null);
  const [language, setLanguage] = useState("english");
  const [character, setCharacter] = useState(null);
  const [englishUi, setEnglishUi] = useState(() => localStorage.getItem("vaakify_english_instructions") === "true");
  setEnglishInstructions(englishUi);
  const changeInstructions = (on) => {
    setEnglishUi(on);
    localStorage.setItem("vaakify_english_instructions", String(on));
  };
  const [wordData, setWordData] = useState(null);
  const [result, setResult] = useState(null);
  const [childAudioUrl, setChildAudioUrl] = useState(null);
  const [drillSequence, setDrillSequence] = useState([]);
  const [sessionId] = useState(() => {
    if (crypto?.randomUUID) return crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  });
  const [attemptNumber, setAttemptNumber] = useState(1);
  const [attemptHistory, setAttemptHistory] = useState([]);
  const [isNewUser, setIsNewUser] = useState(false);
  // Set while a signed-in account still needs a verified phone and/or an email.
  const [profileGap, setProfileGap] = useState(null);
  const [trialStatus, setTrialStatus] = useState(null);
  const [consentGap, setConsentGap] = useState(null);
  const [trialDaysRemaining, setTrialDaysRemaining] = useState(null);
  const [pendingEmail, setPendingEmail] = useState(null);
  const [pendingName, setPendingName] = useState(null);
  const [childEmail, setChildEmail] = useState(null);
  const [verifyReturnTo, setVerifyReturnTo] = useState("signup");
  const [phoneAuthReturnTo, setPhoneAuthReturnTo] = useState(SCREENS.LOGIN);
  const [darkMode, setDarkMode] = useState(() => getStoredDarkMode());

  useEffect(() => {
    const want = screen === SCREENS.PRIVACY ? "/privacy" : screen === SCREENS.TERMS ? "/terms" : "/";
    const legalPaths = ["/privacy", "/terms"];
    const here = window.location.pathname.replace(/\/+$/, "") || "/";
    if (want !== "/" && here !== want) window.history.pushState({}, "", want);
    else if (want === "/" && legalPaths.includes(here)) window.history.replaceState({}, "", "/");
  }, [screen]);

  // ── Page titles: one per screen, so screen readers and the browser's history list say where you are ──
  const baseTitle = useRef(document.title);
  useEffect(() => {
    const names = {
      [SCREENS.LOGIN]: "Sign in", [SCREENS.SIGNUP]: "Create account", [SCREENS.PHONE_AUTH]: "Sign in with phone",
      [SCREENS.VERIFY_EMAIL]: "Verify your email", [SCREENS.PAYWALL]: "Plans", [SCREENS.LANGUAGE_SELECT]: "Choose a language",
      [SCREENS.CHARACTER_SELECT]: "Choose a friend", [SCREENS.THERAPIST_INPUT]: "Choose a word", [SCREENS.PRACTICE]: "Practice",
      [SCREENS.RESULT]: "Your result", [SCREENS.DRILL]: "Sound practice", [SCREENS.PROGRESS]: "Your progress",
      [SCREENS.SETTINGS]: "Settings", [SCREENS.PRIVACY]: "Privacy Policy", [SCREENS.TERMS]: "Terms of Service",
      [SCREENS.WHO]: "Who's continuing?", [SCREENS.COMPLETE_PROFILE]: "Finish your profile", [SCREENS.CONSENT]: "Parent consent",
    };
    document.title = names[screen] ? `${names[screen]} · Vaakify` : baseTitle.current;
  }, [screen]);

  // ── Phone Back button: step back inside the app instead of leaving the site ──
  // Gates (consent, profile, verify, expired plan) and the first screens (homepage, language, word picker) have no
  // target, so Back behaves normally there. One sentinel history entry is kept above the page while a target exists.
  const sentinelRef = useRef(false);
  const ignorePopRef = useRef(false);
  const navRef = useRef(null);
  const backTarget = (scr) => {
    switch (scr) {
      case SCREENS.WHO: case SCREENS.SIGNUP: return SCREENS.HOMEPAGE;
      case SCREENS.LOGIN: return getAccounts().length ? SCREENS.WHO : SCREENS.HOMEPAGE;
      case SCREENS.PHONE_AUTH: return phoneAuthReturnTo;
      case SCREENS.PAYWALL: return trialStatus === "expired" ? null : (childId ? SCREENS.THERAPIST_INPUT : SCREENS.HOMEPAGE);
      case SCREENS.CHARACTER_SELECT: return character ? SCREENS.THERAPIST_INPUT : SCREENS.LANGUAGE_SELECT;
      case SCREENS.PRACTICE: case SCREENS.RESULT: case SCREENS.DRILL: case SCREENS.PROGRESS: case SCREENS.SETTINGS:
        return SCREENS.THERAPIST_INPUT;
      default: return null;
    }
  };
  useEffect(() => {
    if (LEGAL.includes(screen)) return; // legal pages already have their own history entry (see the effect above)
    const has = !!backTarget(screen);
    if (has && !sentinelRef.current) {
      window.history.pushState({ vaakify: true }, "");
      sentinelRef.current = true;
    } else if (!has && sentinelRef.current) {
      sentinelRef.current = false;
      ignorePopRef.current = true;
      window.history.back();
    }
  });
  useEffect(() => {
    const onPop = () => {
      if (ignorePopRef.current) { ignorePopRef.current = false; return; }
      const { screen: cur, goBack } = navRef.current;
      if (LEGAL.includes(cur)) {
        const path = window.location.pathname.replace(/\/+$/, "");
        if (path !== "/privacy" && path !== "/terms") setScreen(SCREENS.HOMEPAGE);
        return;
      }
      if (sentinelRef.current) { sentinelRef.current = false; goBack(); }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      setStoredDarkMode(next);
      return next;
    });
  };
  const [showTutorial, setShowTutorial] = useState(false);
  const [showSpotlight, setShowSpotlight] = useState(false);

  // Hints are scoped per-screen (not one long cross-screen chain) so they
  // work correctly whether triggered automatically on first visit to a
  // screen, or manually via the floating button from wherever the user is.
  const SCREEN_HINTS = {
    [SCREENS.CHARACTER_SELECT]: [
      { targetId: "hint-character-card", text: "hintCharacter" },
    ],
    [SCREENS.THERAPIST_INPUT]: [
      { targetId: "hint-word-input", text: "hintType" },
      { targetId: "hint-word-submit", text: "hintReady" },
    ],
    [SCREENS.PRACTICE]: [
      { targetId: "hint-hear-voice", text: "hintHear" },
      { targetId: "hint-mic-button", text: "hintMic" },
    ],
    [SCREENS.RESULT]: [
      { targetId: "hint-result-action", text: "hintResult" },
    ],
  };

  const spotlightSeenKey = (scr) => `vaaksiddhi_spotlight_seen_${childId}_${scr}`;

  const hintsOffKey = () => `vaaksiddhi_hints_off_${childId}`;
  const tutorialSeenKey = () => `vaaksiddhi_tutorial_seen_${childId}`;

  const handleSpotlightComplete = () => {
    setShowSpotlight(false);
    if (childId) localStorage.setItem(spotlightSeenKey(screen), "true");
  };

  // Skip = "stop showing me the walkthrough" for this account, on every screen.
  const handleSpotlightSkip = () => {
    setShowSpotlight(false);
    if (childId) localStorage.setItem(hintsOffKey(), "true");
  };

  const handleTutorialClose = () => {
    setShowTutorial(false);
    if (childId) localStorage.setItem(tutorialSeenKey(), "true");
  };

  const handleTutorialSkip = () => {
    handleTutorialClose();
    if (childId) localStorage.setItem(hintsOffKey(), "true");
  };

  // Auto-show hints the first time a new user reaches a screen that has them.
  // Waits for the modal Tutorial to close first so the two don't stack on top
  // of each other (both can trigger off the same screen-change event).
  useEffect(() => {
    if (!isNewUser || !childId || showTutorial) return;
    if (localStorage.getItem(hintsOffKey())) return;
    const hints = SCREEN_HINTS[screen];
    if (!hints) return;
    if (localStorage.getItem(spotlightSeenKey(screen))) return;
    setShowSpotlight(true);
  }, [screen, isNewUser, childId, showTutorial]);

  const saveProfile = async (updates) => {
    if (!childId) return;
    try {
      await authFetch(`${BACKEND_URL}/auth/profile`, childId, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_id: childId, ...updates }),
      });
    } catch {
      // Non-fatal — profile save failing shouldn't block the child from practicing
    }
  };

  useEffect(() => initMoonCursor(), []);
  useEffect(() => {
    const onDenied = async (e) => {
      if (e.detail === 402) { setTrialStatus("expired"); setScreen(SCREENS.PAYWALL); return; }
      if (e.detail === 403) {
        // Consent missing or out of date: resume the session, which routes to the consent screen.
        const id = getLastActive();
        const token = id && getSession(id);
        try {
          const res = await fetch(`${BACKEND_URL}/auth/resume`, {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }),
          });
          const data = await res.json();
          if (data.success) { handleLoginRef.current(data); return; }
        } catch { /* fall through to login */ }
      }
      setScreen(SCREENS.LOGIN);
    };
    window.addEventListener("vaakify:access", onDenied);
    return () => window.removeEventListener("vaakify:access", onDenied);
  }, []);
  // Lets CSS pick the right font and drop letter-spacing for Devanagari/Kannada.
  useEffect(() => {
    const inApp = [SCREENS.CHARACTER_SELECT, SCREENS.THERAPIST_INPUT, SCREENS.PRACTICE, SCREENS.RESULT, SCREENS.DRILL, SCREENS.PROGRESS].includes(screen);
    document.documentElement.lang = inApp ? ({ hindi: "hi", kannada: "kn" }[language] || "en") : "en";
    setShownLanguage(inApp ? language : "english");
  }, [screen, language]);
  useEffect(() => { setCursorCharacter(character); }, [character]);

  // No auto-resume on load: a fresh load always opens the "Who's continuing?" picker.

  const handleLoginRef = useRef(null);
  const handleLogin = (data, isNew = false) => {
    rememberAccount({ account_id: data.account_id, name: data.name, email: data.email });
    saveSession(data.account_id, data.session_token);
    setLastActive(data.account_id);
    setChildId(data.account_id);
    setChildName(data.name);
    setIsNewUser(isNew);
    setTrialStatus(data.trial_status);
    setTrialDaysRemaining(data.trial_days_remaining);
    if (data.email) setChildEmail(data.email);
    if (data.language) setLanguage(data.language);
    if (data.character) setCharacter(data.character);

    // Every account needs an email AND a verified phone. Google / phone-only / older
    // accounts that are missing one are asked for it before going any further.
    if ((data.needs_mobile || data.needs_email) && data.session_token) {
      setProfileGap({ name: data.name, token: data.session_token, needsMobile: !!data.needs_mobile, needsEmail: !!data.needs_email });
      setScreen(SCREENS.COMPLETE_PROFILE);
      return;
    }
    setProfileGap(null);

    // A parent/guardian must agree to recording processing before anything records or scores.
    if (data.needs_consent && data.session_token) {
      setConsentGap({ name: data.name, token: data.session_token, version: data.consent_version });
      setScreen(SCREENS.CONSENT);
      return;
    }
    setConsentGap(null);

    if (data.trial_status === "expired") {
      setScreen(SCREENS.PAYWALL);
      return;
    }

    if (data.character && data.language) {
      // Returning user with a saved profile — skip straight to practice, sidebar-only from here on
      setScreen(SCREENS.THERAPIST_INPUT);
    } else {
      // New user, or one who never finished onboarding — go through selection
      setScreen(SCREENS.LANGUAGE_SELECT);
    }
  };
  handleLoginRef.current = handleLogin;

  const handleHome = () => {
    setCharacter(character); // keep current character
    setWordData(null);
    setResult(null);
    setAttemptNumber(1);
    setAttemptHistory([]);
    setScreen(SCREENS.THERAPIST_INPUT);
  };

  const handleSwitchLanguage = async (lang) => {
    setLanguage(lang);
    saveProfile({ language: lang });

    const wordIsActive =
      wordData?.english_word &&
      [SCREENS.PRACTICE, SCREENS.RESULT, SCREENS.DRILL].includes(screen);

    if (wordIsActive) {
      try {
        let targetText = wordData.english_word;
        if (lang !== "english") {
          const t = await translateWord(wordData.english_word, lang);
          targetText = t.translated || wordData.english_word;
        }
        const data = await inputWord({ text: targetText, character, language: lang });
        if (data?.word && !data.word_not_found) {
          handleWordReady(data);
          return;
        }
      } catch {
        // fall through to character select on any failure
      }
    }

    setScreen(SCREENS.CHARACTER_SELECT);
  };

  const handleLanguageSelect = (lang) => {
    setLanguage(lang);
    saveProfile({ language: lang });
    setScreen(SCREENS.CHARACTER_SELECT);
  };

  const handleCharacterSelect = (charId) => {
    setCharacter(charId);
    saveProfile({ character: charId });
    setScreen(SCREENS.THERAPIST_INPUT);
    if (isNewUser && childId && !localStorage.getItem(tutorialSeenKey())) {
      setShowTutorial(true);
    }
  };

  const handleSwitchCharacter = (charId) => {
    setCharacter(charId);
    saveProfile({ character: charId });
  };

  const handleWordReady = (data) => {
    setWordData({
      ...data,
      images: data.images || (data.image_base64 ? [{ label: data.word, image_base64: data.image_base64 }] : [])
    });
    setAttemptNumber(1);
    setScreen(SCREENS.PRACTICE);
  };

  const handleResult = (res) => {
    setResult(res);
    setChildAudioUrl(res.childAudioUrl);
    setAttemptHistory(res.attemptHistory || []);
    if (res.enter_drill_mode && res.drill_sequence?.length > 0) {
      setDrillSequence(res.drill_sequence);
    }
    setScreen(SCREENS.RESULT);
  };

  const handleRetry = () => {
    setAttemptNumber((n) => n + 1);
    setScreen(SCREENS.PRACTICE);
  };

  const handleNextWord = () => {
    setWordData(null);
    setResult(null);
    setChildAudioUrl(null);
    setAttemptNumber(1);
    setAttemptHistory([]);
    setScreen(SCREENS.THERAPIST_INPUT);
  };

  // Kept current after every render so the popstate listener (added once) always sees the latest screen.
  useEffect(() => {
    navRef.current = {
      screen,
      goBack: () => {
        const target = backTarget(screen);
        if (!target) return;
        if (target === SCREENS.THERAPIST_INPUT && [SCREENS.PRACTICE, SCREENS.RESULT, SCREENS.DRILL].includes(screen)) handleNextWord();
        else setScreen(target);
      },
    };
  });
  const handleDrill = () => {
    if (drillSequence.length > 0) {
      setScreen(SCREENS.DRILL);
    }
  };

  const handleDrillComplete = () => {
    setScreen(SCREENS.THERAPIST_INPUT);
  };

  const handleSwitchAccount = () => {
    clearLastActive();
    setChildId(null); setChildName(null); setChildEmail(null);
    setCharacter(null); setLanguage("english");
    setWordData(null); setResult(null);
    setTrialStatus(null); setTrialDaysRemaining(null);
    setPrefillEmail("");
    setScreen(SCREENS.WHO);
  };

  // Log out: end this device's session (and revoke the token server-side), then go back to the
  // profile picker. The profile tile stays, but picking it again asks for the password.
  const handleLogout = () => {
    const id = childId || getLastActive();
    const token = id ? getSession(id) : null;
    if (token) {
      fetch(`${BACKEND_URL}/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
        keepalive: true,
      }).catch(() => { /* offline: the local session is cleared below regardless */ });
    }
    if (id) clearSession(id);
    setProfileGap(null);
    setIsNewUser(false);
    setShowTutorial(false);
    setShowSpotlight(false);
    handleSwitchAccount();
  };

  const handleAccountDeleted = () => {
    if (childId) forgetAccount(childId);
    setChildId(null);
    setChildName(null);
    setChildEmail(null);
    setCharacter(null);
    setLanguage("english");
    setWordData(null);
    setResult(null);
    setTrialStatus(null);
    setTrialDaysRemaining(null);
    setScreen(getAccounts().length ? SCREENS.WHO : SCREENS.LOGIN);
  };


  if (screen === SCREENS.PRIVACY) {
    return <LegalPage type="privacy" onBack={() => setScreen(SCREENS.HOMEPAGE)} />;
  }

  if (screen === SCREENS.TERMS) {
    return <LegalPage type="terms" onBack={() => setScreen(SCREENS.HOMEPAGE)} />;
  }

  if (screen === SCREENS.WHO) {
    return (
      <WhoIsContinuing
        darkMode={darkMode}
        onBack={() => setScreen(SCREENS.HOMEPAGE)}
        onPick={async (a) => {
          const token = getSession(a.account_id);
          if (token) {
            try {
              const res = await fetch(`${BACKEND_URL}/auth/resume`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ token }),
              });
              const data = await res.json();
              if (data.success) { handleLogin(data); return; }
              if (data.expired) clearSession(a.account_id);
            } catch { /* offline or server error: fall back to login screen */ }
          }
          setPrefillEmail(a.email || "");
          setScreen(SCREENS.LOGIN);
        }}
        onAddAccount={() => { setPrefillEmail(""); setScreen(SCREENS.LOGIN); }}
      />
    );
  }

  if (screen === SCREENS.CONSENT && consentGap) {
    return (
      <ConsentScreen
        name={consentGap.name}
        token={consentGap.token}
        version={consentGap.version}
        onAccepted={(data) => handleLogin(data, isNewUser)}
        onDecline={handleLogout}
        darkMode={darkMode}
      />
    );
  }

  if (screen === SCREENS.COMPLETE_PROFILE && profileGap) {
    return (
      <CompleteProfile
        key={profileGap.needsMobile ? "mobile" : "email"}
        name={profileGap.name}
        token={profileGap.token}
        needsMobile={profileGap.needsMobile}
        needsEmail={profileGap.needsEmail}
        onUpdated={(data) => handleLogin(data, isNewUser)}
        onLogout={handleLogout}
        darkMode={darkMode}
      />
    );
  }

  if (screen === SCREENS.HOMEPAGE) {
    return (
      <Homepage
        onSignIn={() => setScreen(getAccounts().length ? SCREENS.WHO : SCREENS.LOGIN)}
        onGetStarted={() => setScreen(getAccounts().length ? SCREENS.WHO : SCREENS.SIGNUP)}
        onSeePlans={() => setScreen(SCREENS.PAYWALL)}
        onSeePrivacy={() => setScreen(SCREENS.PRIVACY)}
        onSeeTerms={() => setScreen(SCREENS.TERMS)}
      />
    );
  }

  if (screen === SCREENS.SIGNUP) {
    return (
      <Signup
        onSignup={(data) => {
          if (data.needs_verification) {
            setPendingEmail(data.email);
            setPendingName(data.name);
            setScreen(SCREENS.VERIFY_EMAIL);
          } else {
            handleLogin(data, true);
          }
        }}
        onGoToLogin={() => setScreen(SCREENS.LOGIN)}
        onGoToPhoneAuth={() => {
          setPhoneAuthReturnTo(SCREENS.SIGNUP);
          setScreen(SCREENS.PHONE_AUTH);
        }}
        onSeePlans={() => setScreen(SCREENS.PAYWALL)}
        darkMode={darkMode}
      />
    );
  }

  if (screen === SCREENS.PHONE_AUTH) {
    return (
      <PhoneAuth
        onAuthed={(data, isNew) => handleLogin(data, isNew)}
        onGoBack={() => setScreen(phoneAuthReturnTo)}
        darkMode={darkMode}
      />
    );
  }

  if (screen === SCREENS.VERIFY_EMAIL) {
    return (
      <VerifyEmail
        email={pendingEmail}
        name={pendingName}
        onVerified={(data) => {
          if (verifyReturnTo === "settings") {
            setVerifyReturnTo("signup");
            setScreen(SCREENS.SETTINGS);
          } else {
            handleLogin(data, true);
          }
        }}
        darkMode={darkMode}
      />
    );
  }

  if (screen === SCREENS.LOGIN) {
    return (
      <Login
        onLogin={handleLogin}
        prefillEmail={prefillEmail}
        onBack={() => setScreen(getAccounts().length ? SCREENS.WHO : SCREENS.HOMEPAGE)}
        onNeedsVerification={(email, name) => {
          setPendingEmail(email);
          setPendingName(name);
          setScreen(SCREENS.VERIFY_EMAIL);
        }}
        onGoToSignup={() => setScreen(SCREENS.SIGNUP)}
        onGoToPhoneAuth={() => {
          setPhoneAuthReturnTo(SCREENS.LOGIN);
          setScreen(SCREENS.PHONE_AUTH);
        }}
        darkMode={darkMode}
      />
    );
  }

  if (screen === SCREENS.PAYWALL) {
    const forced = trialStatus === "expired";
    return (
      <Paywall
        name={childName}
        darkMode={darkMode}
        sessionToken={childId ? getSession(childId) : null}
        expired={forced}
        backLabel={forced ? "Log out" : "Back"}
        onBack={forced ? handleLogout : () => setScreen(childId ? SCREENS.THERAPIST_INPUT : SCREENS.HOMEPAGE)}
        onNeedLogin={() => setScreen(SCREENS.LOGIN)}
        onSubscribed={(data) => {
          setTrialStatus(data.trial_status || "active");
          setTrialDaysRemaining(data.trial_days_remaining ?? null);
          setScreen(character && language ? SCREENS.THERAPIST_INPUT : SCREENS.LANGUAGE_SELECT);
        }}
      />
    );
  }

  return (
    <div key={screen} role="main" className="screen-transition" style={{ minHeight: "100vh", background: "transparent" }}>
      {screen === SCREENS.LANGUAGE_SELECT && (
        <LanguageSelect onSelect={handleLanguageSelect} englishUi={englishUi} onInstructionsChange={changeInstructions} darkMode={darkMode} />
      )}
      {screen === SCREENS.CHARACTER_SELECT && (
        <CharacterSelect onSelect={handleCharacterSelect} language={language} darkMode={darkMode} />
      )}
      {screen === SCREENS.THERAPIST_INPUT && (
        <TherapistInput character={character} language={language} onWordReady={handleWordReady} onSwitchCharacter={handleSwitchCharacter} darkMode={darkMode} childId={childId} onOpenProgress={() => setScreen(SCREENS.PROGRESS)} />
      )}
      {screen === SCREENS.PRACTICE && (
        <PracticeScreen
          onRedraw={async (hint) => {
            const word = wordData.word;
            const d = await inputWord({ text: word, character, language, redraw: true, hint });
            // The picture may arrive after the teacher moved on, so only swap it into the same word.
            if (d?.image_base64) setWordData((w) => (w && w.word === word ? { ...w, image_base64: d.image_base64, images: d.images } : w));
            return !!d?.image_base64;
          }}
          character={character}
          language={language}
          wordData={wordData}
          sessionId={sessionId}
          childId={childId}
          attemptNumber={attemptNumber}
          attemptHistory={attemptHistory}
          onResult={handleResult}
          onSwitchCharacter={handleSwitchCharacter}
          darkMode={darkMode}
        />
      )}
      {screen === SCREENS.RESULT && result?.sentence_words && (
        <SentenceResult
          result={result}
          character={character}
          language={language}
          darkMode={darkMode}
          onRetry={handleRetry}
          onNext={handleNextWord}
          onPractise={async (word) => {
            try {
              const data = await inputWord({ text: word, character, language });
              if (data?.word && !data.word_not_found) handleWordReady(data);
            } catch (err) { console.error(err); }
          }}
        />
      )}
      {screen === SCREENS.RESULT && !result?.sentence_words && (
        <ResultScreen
          character={character}
          language={language}
          result={result}
          childAudioUrl={childAudioUrl}
          onRetry={handleRetry}
          onNextWord={handleNextWord}
          onDrill={handleDrill}
          darkMode={darkMode}
        />
      )}
      {screen === SCREENS.PROGRESS && (
        <ProgressScreen language={language} childId={childId} character={character} darkMode={darkMode} onBack={() => setScreen(SCREENS.THERAPIST_INPUT)} />
      )}
      {screen === SCREENS.SETTINGS && (
        <Settings
          childId={childId}
          childName={childName}
          childEmail={childEmail}
          trialStatus={trialStatus}
          trialDaysRemaining={trialDaysRemaining}
          onSeePlans={() => setScreen(SCREENS.PAYWALL)}
          darkMode={darkMode}
          onBack={() => setScreen(SCREENS.THERAPIST_INPUT)}
          onEmailChanged={(newEmail) => setChildEmail(newEmail)}
          onNeedsEmailVerification={(email, name) => {
            setPendingEmail(email);
            setPendingName(name);
            setVerifyReturnTo("settings");
            setScreen(SCREENS.VERIFY_EMAIL);
          }}
          onAccountDeleted={handleAccountDeleted}
          onSwitchAccount={handleSwitchAccount}
          onLogout={handleLogout}
        />
      )}
      {screen === SCREENS.DRILL && (
        <DrillScreen
          character={character}
          language={language}
          drillSequence={drillSequence}
          onComplete={handleDrillComplete}
          onSwitchCharacter={handleSwitchCharacter}
          darkMode={darkMode}
        />
      )}
      <Sidebar
        character={character || "BOLT"}
        language={language}
        currentScreen={screen}
        onSwitchCharacter={handleSwitchCharacter}
        onSwitchLanguage={handleSwitchLanguage}
        englishUi={englishUi}
        onInstructionsChange={changeInstructions}
        onHome={handleHome}
        onShowTutorial={() => setShowTutorial(true)}
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
        childId={childId}
        onOpenProgress={() => setScreen(SCREENS.PROGRESS)}
        onOpenSettings={() => setScreen(SCREENS.SETTINGS)}
        onOpenPaywall={() => setScreen(SCREENS.PAYWALL)}
        onLogout={handleLogout}
      />
      <DrawToasts language={language} onPractise={handleWordReady} />
      {showTutorial && <Tutorial language={language} onClose={handleTutorialClose} onSkip={handleTutorialSkip} darkMode={darkMode} />}
      {showSpotlight && SCREEN_HINTS[screen] && (
        <SpotlightHint language={language} steps={SCREEN_HINTS[screen]} onComplete={handleSpotlightComplete} onSkip={handleSpotlightSkip} darkMode={darkMode} />
      )}
      {SCREEN_HINTS[screen] && (
        <button
          onClick={() => setShowSpotlight(true)}
          style={{
            position: "fixed", bottom: "20px", right: "16px", zIndex: 100,
            width: "56px", height: "56px", borderRadius: "50%",
            background: "#E8825A", border: "none", boxShadow: "0 4px 16px #E8825A66",
            cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: "1.5rem",
          }}
          title={tr(language, "showMe")}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>
        </button>
      )}
    </div>
  );
}

export default function App() {
  // The admin page is its own tiny app: it never loads the practice screens, and the page itself asks for a password.
  const isAdmin = window.location.pathname.replace(/\/+$/, "") === "/admin";
  return (
    <Suspense fallback={<Splash />}>
      {isAdmin ? <Admin /> : <AppInner />}
    </Suspense>
  );
}
