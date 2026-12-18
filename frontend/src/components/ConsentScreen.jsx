import { useState } from "react";
import { LIGHT_THEMES, DARK_THEMES, getSurface } from "../utils/themes";
import VaakifyMark from "./VaakifyMark";
import ManasBadge from "./ManasBadge";
import { API_BASE } from "../utils/config";

/**
 * Parent / guardian consent, shown after sign-in until it is given (and again
 * whenever the consent text changes). Nothing records or scores until then.
 *
 * props: name, token, version, onAccepted(authResponse), onDecline, darkMode
 */
export default function ConsentScreen({ name, token, version, onAccepted, onDecline, darkMode }) {
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const bg = darkMode ? DARK_THEMES.DEFAULT.bgGradient : LIGHT_THEMES.DEFAULT.bgGradient;
  const textColor = darkMode ? "#F0DCCF" : "#3A2E2C";
  const labelColor = darkMode ? "#B08F7A" : "#7A5A4A";
  const font = "Nunito, sans-serif";
  const linkStyle = { color: "#B4532D", fontWeight: 800 };

  const accept = async () => {
    if (!agreed || loading) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/consent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, version }),
      });
      const data = await res.json();
      if (data.success) { onAccepted(data); return; }
      if (data.expired) { onDecline(); return; }
      setError(data.error || "Something went wrong. Please try again.");
    } catch {
      setError("Could not connect. Please check your internet and try again.");
    } finally {
      setLoading(false);
    }
  };

  const point = { fontFamily: font, fontSize: "0.9rem", color: textColor, lineHeight: 1.55, margin: "0 0 10px 0" };

  return (
    <div role="main" style={{ minHeight: "100vh", background: bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "14px" }}>
      <div style={{ width: "100%", maxWidth: "560px" }}>
        <div style={{ textAlign: "center", marginBottom: "20px" }}>
          <VaakifyMark size={56} style={{ display: "block", margin: "0 auto 10px auto" }} />
          <h1 style={{ fontFamily: font, fontSize: "1.6rem", fontWeight: 900, color: textColor, margin: "0 0 8px 0" }}>Parent or guardian, please read</h1>
          <p style={{ fontFamily: font, fontSize: "0.88rem", color: labelColor, margin: 0 }}>
            {name ? `Before ${name} starts, ` : "Before your child starts, "}we need an adult to agree to how voice recordings are used.
          </p>
        </div>

        <div style={{ background: getSurface(darkMode, 0.9), borderRadius: "22px", padding: "14px", boxShadow: "0 4px 24px rgba(0,0,0,0.08)" }}>
          <p style={point}><strong>Word practice.</strong> Your child's recording is sent to our servers to give pronunciation feedback, then deleted. We keep only the result (the word, right or wrong, and the time), never the audio.</p>
          <p style={point}><strong>Sentence practice.</strong> The recording is also sent to Microsoft Azure AI Speech, which scores it for us. We do not store the audio.</p>
          <p style={point}>We never sell children's data, show ads, or use recordings to train AI models. You can delete the account and all its data from Settings at any time.</p>

          <label style={{ display: "flex", gap: "12px", alignItems: "flex-start", margin: "18px 0 6px", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              style={{ width: "22px", height: "22px", marginTop: "2px", flexShrink: 0, accentColor: "#B4532D" }}
            />
            <span style={{ fontFamily: font, fontSize: "0.9rem", color: textColor, lineHeight: 1.5 }}>
              I am this child's parent or legal guardian (or an adult authorised by them), and I agree to the processing of my child's voice recordings as described above. I have read the{" "}
              <a href="/privacy" target="_blank" rel="noopener noreferrer" style={linkStyle}>Privacy Policy</a> and{" "}
              <a href="/terms" target="_blank" rel="noopener noreferrer" style={linkStyle}>Terms</a>.
            </span>
          </label>

          {error && <p role="alert" style={{ fontFamily: font, fontSize: "0.85rem", color: "#C0392B", margin: "10px 0 0 0" }}>{error}</p>}

          <button
            onClick={accept}
            disabled={!agreed || loading}
            style={{
              width: "100%", padding: "16px", marginTop: "16px", background: "#B4532D", color: "#fff", border: "none",
              borderRadius: "14px", fontFamily: font, fontSize: "1rem", fontWeight: 800,
              cursor: !agreed || loading ? "not-allowed" : "pointer", opacity: !agreed || loading ? 0.5 : 1,
            }}
          >
            {loading ? "Saving…" : "I agree, continue"}
          </button>
          <div style={{ textAlign: "center", marginTop: "14px" }}>
            <button onClick={onDecline} style={{ background: "none", border: "none", fontFamily: font, fontSize: "0.85rem", fontWeight: 700, color: labelColor, cursor: "pointer", padding: 0 }}>
              No thanks, sign out
            </button>
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "center", marginTop: "22px" }}><ManasBadge /></div>
      </div>
    </div>
  );
}
