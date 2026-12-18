import { useState, useEffect } from "react";
import { LIGHT_THEMES, DARK_THEMES, getSurface } from "../utils/themes";
import VaakifyMark from "./VaakifyMark";
import ManasBadge from "./ManasBadge";
import GoogleAuthButton from "./GoogleAuthButton";
import PasswordInput from "./PasswordInput";
import { API_BASE } from "../utils/config";

const BACKEND_URL = API_BASE;

export default function Signup({ onSignup, onGoToLogin, onGoToPhoneAuth, onSeePlans, darkMode }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Step 2: the server texted a code to this number; the account is only created once it's entered.
  const [step, setStep] = useState("form");
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleSubmit = async (withCode = false) => {
    setError("");
    if (!name.trim() || !email.trim() || !mobile.trim() || !password.trim()) {
      setError("Please fill in your name, email, mobile number, and password.");
      return;
    }
    if (mobile.replace(/\D/g, "").length < 10) {
      setError("Please enter a valid mobile number, e.g. +91 98765 43210.");
      return;
    }
    if (withCode && code.trim().length < 4) {
      setError("Please enter the code we texted you.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password: password.trim(),
          mobile: mobile.trim(),
          ...(withCode ? { code: code.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (data.success) {
        onSignup(data, true);
      } else if (data.needs_phone_code) {
        setSentTo(data.mobile || mobile.trim());
        setStep("code");
        if (!withCode) setCooldown(30);
        if (withCode) setError(data.error || "Incorrect or expired code.");
      } else {
        setError(data.error || "Something went wrong. Please try again.");
      }
    } catch {
      setError("Could not connect. Please check your internet and try again.");
    } finally {
      setLoading(false);
    }
  };

  const bgGradient = darkMode ? DARK_THEMES.DEFAULT.bgGradient : LIGHT_THEMES.DEFAULT.bgGradient;
  const textColor = darkMode ? "#F0DCCF" : "#3A2E2C";
  const labelColor = darkMode ? "#B08F7A" : "#9A7A6A";
  const inputStyle = {
    width: "100%", padding: "14px 16px", borderRadius: "14px",
    border: "2px solid rgba(0,0,0,0.08)", fontSize: "1rem",
    fontFamily: "Nunito, sans-serif", marginBottom: "16px",
    outline: "none", boxSizing: "border-box", caretColor: "#E8825A",
    color: darkMode ? "#F0DCCF" : "#2C2C2A", background: getSurface(darkMode, 1),
  };

  if (step === "code") {
    const btn = {
      width: "100%", padding: "16px", marginTop: "16px", background: "#B4532D", color: "#fff",
      border: "none", borderRadius: "14px", fontFamily: "Nunito, sans-serif", fontSize: "1rem",
      fontWeight: 900, cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1,
    };
    const link = { background: "none", border: "none", fontFamily: "Nunito, sans-serif", fontSize: "0.82rem", fontWeight: 700, cursor: "pointer", padding: 0 };
    return (
      <div role="main" style={{ minHeight: "100vh", background: bgGradient, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "14px" }}>
        <div style={{ width: "100%", maxWidth: "380px" }}>
          <div style={{ textAlign: "center", marginBottom: "14px" }}>
            <h1 style={{ fontFamily: "Nunito, sans-serif", fontSize: "1.7rem", fontWeight: 900, color: textColor, margin: "0 0 8px 0" }}>Verify your phone</h1>
            <p style={{ fontFamily: "Nunito, sans-serif", fontSize: "0.9rem", color: labelColor, margin: 0 }}>
              We sent a code to <strong>{sentTo}</strong>
            </p>
          </div>
          <div style={{ background: getSurface(darkMode, 0.9), borderRadius: "22px", padding: "28px 24px", boxShadow: "0 4px 24px rgba(0,0,0,0.08)" }}>
            <label style={{ display: "block", fontFamily: "Nunito, sans-serif", fontWeight: 600, fontSize: "0.8rem", color: labelColor, marginBottom: "6px" }}>Verification code</label>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit(true)}
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              placeholder="123456"
              style={{ ...inputStyle, marginBottom: "8px", textAlign: "center", letterSpacing: "0.3em", fontSize: "1.3rem", fontWeight: 800 }}
            />
            {error && (
              <p style={{ color: "#E05555", fontSize: "0.8rem", fontFamily: "Nunito, sans-serif", fontWeight: 600, margin: "6px 0 0 0" }}>{error}</p>
            )}
            <button onClick={() => handleSubmit(true)} disabled={loading} style={btn}>
              {loading ? "..." : "Verify & start free trial 🚀"}
            </button>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "18px" }}>
              <button
                onClick={() => { setCode(""); setError(""); setStep("form"); }}
                style={{ ...link, color: labelColor }}
              >
                ← Change details
              </button>
              <button
                onClick={() => { setCode(""); handleSubmit(false); }}
                disabled={loading || cooldown > 0}
                style={{ ...link, color: "#E8825A", opacity: cooldown > 0 ? 0.5 : 1, cursor: cooldown > 0 ? "default" : "pointer" }}
              >
                {cooldown > 0 ? `Resend code (${cooldown}s)` : "Resend code"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div role="main" style={{ minHeight: "100vh", background: bgGradient, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "14px", position: "relative" }}>
      <div style={{ width: "100%", maxWidth: "380px", position: "relative", zIndex: 1 }}>

        <div style={{ textAlign: "center", marginBottom: "14px" }}>
          <div style={{ width: "64px", height: "64px", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 10px auto" }}>
            <VaakifyMark size={56} style={{ display: "block", margin: "0 auto" }} />
          </div>
          <h1 style={{ fontFamily: "Nunito, sans-serif", fontSize: "1.9rem", fontWeight: 900, color: textColor, margin: "0 0 6px 0" }}>
            Start your free trial
          </h1>
          <p style={{ color: "#E8825A", fontSize: "0.85rem", fontWeight: 600, margin: "0 0 10px 0" }}>
            7 days free — no card required
          </p>
          {onSeePlans && (
            <button onClick={onSeePlans} style={{ background: "none", border: "none", color: labelColor, fontSize: "0.8rem", fontWeight: 600, textDecoration: "underline", cursor: "pointer", fontFamily: "Nunito, sans-serif" }}>
              View plans & pricing
            </button>
          )}
        </div>

        <div style={{ background: getSurface(darkMode, 0.9), borderRadius: "22px", padding: "28px 24px", boxShadow: "0 4px 24px rgba(0,0,0,0.08)" }}>
          <label style={{ display: "block", fontFamily: "Nunito, sans-serif", fontWeight: 600, fontSize: "0.8rem", color: labelColor, marginBottom: "6px" }}>Your name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Priya Sharma" style={inputStyle} />

          <label style={{ display: "block", fontFamily: "Nunito, sans-serif", fontWeight: 600, fontSize: "0.8rem", color: labelColor, marginBottom: "6px" }}>Email</label>
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" type="email" style={inputStyle} />

          <label style={{ display: "block", fontFamily: "Nunito, sans-serif", fontWeight: 600, fontSize: "0.8rem", color: labelColor, marginBottom: "6px" }}>
            Mobile number
          </label>
          <input value={mobile} onChange={(e) => setMobile(e.target.value.replace(/[^\d+\s]/g, ""))} placeholder="+91 98765 43210" type="tel" style={inputStyle} />

          <label style={{ display: "block", fontFamily: "Nunito, sans-serif", fontWeight: 600, fontSize: "0.8rem", color: labelColor, marginBottom: "6px" }}>Password</label>
          <PasswordInput
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSubmit(false)}
            placeholder="At least 6 characters"
            autoComplete="new-password"
            darkMode={darkMode}
            style={{ ...inputStyle, marginBottom: "8px" }}
          />

          {error && (
            <p style={{ color: "#E05555", fontSize: "0.8rem", fontFamily: "Nunito, sans-serif", fontWeight: 600, margin: "6px 0 0 0" }}>
              {error}
            </p>
          )}

          <button
            onClick={() => handleSubmit(false)}
            disabled={loading}
            style={{
              width: "100%", padding: "16px", marginTop: "20px",
              background: "#B4532D", color: "#fff", border: "none",
              borderRadius: "14px", fontFamily: "Nunito, sans-serif",
              fontSize: "1rem", fontWeight: 800, cursor: loading ? "not-allowed" : "pointer",
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? "..." : "Continue"}
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "20px 0" }}>
            <div style={{ flex: 1, height: "1px", background: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.1)" }} />
            <span style={{ fontSize: "0.8rem", fontWeight: 600, color: labelColor, fontFamily: "Nunito, sans-serif" }}>or</span>
            <div style={{ flex: 1, height: "1px", background: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.1)" }} />
          </div>

          <GoogleAuthButton
            darkMode={darkMode}
            onSuccess={(data) => onSignup(data, data.is_new)}
            onError={setError}
          />

          <button
            onClick={onGoToPhoneAuth}
            style={{
              width: "100%", padding: "13px 16px", marginTop: "10px",
              background: "none", border: darkMode ? "2px solid rgba(255,255,255,0.12)" : "2px solid rgba(0,0,0,0.1)",
              borderRadius: "14px", fontFamily: "Nunito, sans-serif", fontSize: "0.95rem",
              fontWeight: 800, color: darkMode ? "#F0DCCF" : "#2C2C2A", cursor: "pointer",
            }}
          >
            📱 Continue with phone
          </button>

          <p style={{ fontSize: "0.8rem", color: labelColor, textAlign: "center", marginTop: "16px", fontFamily: "Nunito, sans-serif" }}>
            Already have an account?{" "}
            <button onClick={onGoToLogin} style={{ background: "none", border: "none", color: "#E8825A", fontWeight: 700, cursor: "pointer", fontFamily: "Nunito, sans-serif", fontSize: "0.8rem", padding: 0 }}>
              Sign in
            </button>
          </p>
        </div>
        <div style={{ display: "flex", justifyContent: "center", marginTop: "22px" }}><ManasBadge /></div>
      </div>
      <style>{`
        input:-webkit-autofill,
        input:-webkit-autofill:hover,
        input:-webkit-autofill:focus {
          -webkit-box-shadow: 0 0 0px 1000px ${darkMode ? "#241D19" : "#ffffff"} inset !important;
          -webkit-text-fill-color: ${darkMode ? "#F0DCCF" : "#2C2C2A"} !important;
          transition: background-color 5000s ease-in-out 0s;
        }
      `}</style>
    </div>
  );
}
