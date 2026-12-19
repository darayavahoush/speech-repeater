import { useState } from "react";
import { getTheme, getSurface } from "../utils/themes";
import PasswordInput from "./PasswordInput";
import { API_BASE } from "../utils/config";
import { authFetch } from "../utils/api";

const BACKEND_URL = API_BASE;

export default function Settings({ childId, childName, childEmail, trialStatus, trialDaysRemaining, onSeePlans, darkMode, onBack, onEmailChanged, onNeedsEmailVerification, onAccountDeleted, onSwitchAccount, onLogout }) {
  const theme = getTheme("BOLT", darkMode); // neutral palette; character isn't relevant here
  const textColor = darkMode ? "#F0DCCF" : "#3A2E2C";
  const labelColor = darkMode ? "#B08F7A" : "#9A7A6A";

  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const [emailSuccess, setEmailSuccess] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  const inputStyle = {
    width: "100%", padding: "12px 14px", borderRadius: "12px",
    border: "2px solid rgba(0,0,0,0.08)", fontSize: "0.95rem",
    fontFamily: "Nunito, sans-serif", marginBottom: "12px",
    outline: "none", boxSizing: "border-box", caretColor: "#E8825A",
    color: darkMode ? "#F0DCCF" : "#2C2C2A", background: getSurface(darkMode, 1),
  };

  const cardStyle = {
    background: getSurface(darkMode, 0.9), borderRadius: "18px",
    padding: "12px", marginBottom: "20px",
    border: `1.5px solid ${theme.accent}33`,
  };

  const handleChangeEmail = async () => {
    setEmailError("");
    setEmailSuccess("");
    if (!newEmail.trim() || !emailPassword.trim()) {
      setEmailError("Enter your new email and current password.");
      return;
    }
    setEmailLoading(true);
    try {
      const res = await authFetch(`${BACKEND_URL}/auth/change-email`, childId, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_id: childId, new_email: newEmail.trim(), password: emailPassword }),
      });
      const data = await res.json();
      if (data.success) {
        onEmailChanged(data.email);
        setNewEmail("");
        setEmailPassword("");
        if (data.needs_verification) {
          onNeedsEmailVerification(data.email, childName);
        } else {
          setEmailSuccess("Email updated.");
        }
      } else {
        setEmailError(data.error || "Could not update email.");
      }
    } catch {
      setEmailError("Could not connect. Please check your internet and try again.");
    } finally {
      setEmailLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteError("");
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") {
      setDeleteError('Type "DELETE" to confirm.');
      return;
    }
    if (!deletePassword.trim()) {
      setDeleteError("Enter your password to confirm.");
      return;
    }
    setDeleteLoading(true);
    try {
      const res = await authFetch(`${BACKEND_URL}/auth/delete-account`, childId, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_id: childId, password: deletePassword }),
      });
      const data = await res.json();
      if (data.success) {
        onAccountDeleted();
      } else {
        setDeleteError(data.error || "Could not delete account.");
      }
    } catch {
      setDeleteError("Could not connect. Please check your internet and try again.");
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", padding: "24px 20px 100px 20px", display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div className="screen-m" style={{ width: "100%",  }}>

        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "14px" }}>
          <button onClick={onBack} className="btn-press" style={{ background: getSurface(darkMode, 0.9), border: `1.5px solid ${theme.accent}44`, borderRadius: "12px", width: "40px", height: "40px", fontSize: "1.1rem", cursor: "pointer", color: theme.text }}>
            ←
          </button>
          <h1 style={{ fontFamily: "Nunito, sans-serif", fontSize: "1.5rem", fontWeight: 900, color: theme.text, margin: 0 }}>
            Settings
          </h1>
        </div>

        <div style={cardStyle}>
          <p style={{ fontFamily: "Nunito, sans-serif", fontWeight: 700, fontSize: "0.9rem", color: textColor, margin: "0 0 4px 0" }}>Subscription</p>
          <p style={{ fontFamily: "Nunito, sans-serif", fontSize: "0.85rem", color: labelColor, margin: "0 0 14px 0" }}>
            {trialStatus === "expired"
              ? "Your free trial has ended."
              : trialStatus === "trial"
              ? `Free trial — ${trialDaysRemaining != null ? `${trialDaysRemaining} day${trialDaysRemaining === 1 ? "" : "s"} left` : "in progress"}`
              : trialStatus
              ? "Active subscription"
              : "—"}
          </p>
          {onSeePlans && (
            <button
              onClick={onSeePlans}
              style={{
                width: "100%", padding: "13px",
                background: trialStatus === "expired" ? "#E8825A" : "transparent",
                color: trialStatus === "expired" ? "#fff" : theme.accent,
                border: trialStatus === "expired" ? "none" : `2px solid ${theme.accent}55`,
                borderRadius: "12px", fontFamily: "Nunito, sans-serif",
                fontSize: "0.9rem", fontWeight: 700, cursor: "pointer",
              }}
            >
              {trialStatus === "expired" ? "Choose a plan" : "See plans & pricing"}
            </button>
          )}
        </div>

        <div style={cardStyle}>
          <p style={{ fontFamily: "Nunito, sans-serif", fontWeight: 700, fontSize: "0.9rem", color: textColor, margin: "0 0 4px 0" }}>Change email</p>
          <p style={{ fontFamily: "Nunito, sans-serif", fontSize: "0.8rem", color: labelColor, margin: "0 0 14px 0" }}>
            Current: <strong style={{ color: textColor }}>{childEmail || "—"}</strong>
          </p>

          <label style={{ display: "block", fontFamily: "Nunito, sans-serif", fontWeight: 600, fontSize: "0.8rem", color: labelColor, marginBottom: "6px" }}>New email</label>
          <input value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="you@example.com" type="email" style={inputStyle} />

          <label style={{ display: "block", fontFamily: "Nunito, sans-serif", fontWeight: 600, fontSize: "0.8rem", color: labelColor, marginBottom: "6px" }}>Current password</label>
          <PasswordInput value={emailPassword} onChange={(e) => setEmailPassword(e.target.value)} darkMode={darkMode} style={{ ...inputStyle, marginBottom: "8px" }} />

          {emailError && (
            <p style={{ color: "#E05555", fontSize: "0.8rem", fontFamily: "Nunito, sans-serif", fontWeight: 600, margin: "6px 0 0 0" }}>{emailError}</p>
          )}
          {emailSuccess && (
            <p style={{ color: "#6BBF7A", fontSize: "0.8rem", fontFamily: "Nunito, sans-serif", fontWeight: 600, margin: "6px 0 0 0" }}>{emailSuccess}</p>
          )}

          <button
            onClick={handleChangeEmail}
            disabled={emailLoading}
            style={{
              width: "100%", padding: "13px", marginTop: "14px",
              background: "#B4532D", color: "#fff", border: "none",
              borderRadius: "12px", fontFamily: "Nunito, sans-serif",
              fontSize: "0.9rem", fontWeight: 700, cursor: emailLoading ? "not-allowed" : "pointer",
              opacity: emailLoading ? 0.7 : 1,
            }}
          >
            {emailLoading ? "..." : "Update email"}
          </button>
        </div>

        <div style={{ ...cardStyle, border: "1.5px solid #E0555533" }}>
          <p style={{ fontFamily: "Nunito, sans-serif", fontWeight: 700, fontSize: "0.9rem", color: "#E05555", margin: "0 0 4px 0" }}>Delete account</p>
          <p style={{ fontFamily: "Nunito, sans-serif", fontSize: "0.8rem", color: labelColor, margin: "0 0 14px 0" }}>
            This permanently deletes the account and all practice history. This can't be undone.
          </p>

          {onSwitchAccount && (
            <button
              onClick={onSwitchAccount}
              style={{ width: "100%", padding: "13px", marginBottom: "14px", background: "none", border: "2px solid rgba(232,130,90,0.5)", color: "#E8825A", borderRadius: "12px", fontFamily: "Nunito, sans-serif", fontSize: "0.9rem", fontWeight: 700, cursor: "pointer" }}
            >
              Switch account
            </button>
          )}
          {onLogout && (
            <button
              onClick={onLogout}
              style={{ width: "100%", padding: "13px", marginBottom: "14px", background: "#E8825A", border: "2px solid #E8825A", color: "#fff", borderRadius: "12px", fontFamily: "Nunito, sans-serif", fontSize: "0.9rem", fontWeight: 700, cursor: "pointer" }}
            >
              Log out
            </button>
          )}
          {!showDeleteConfirm ? (
            <button
              onClick={() => setShowDeleteConfirm(true)}
              style={{
                width: "100%", padding: "13px",
                background: "transparent", color: "#E05555", border: "2px solid #E0555555",
                borderRadius: "12px", fontFamily: "Nunito, sans-serif",
                fontSize: "0.9rem", fontWeight: 700, cursor: "pointer",
              }}
            >
              Delete my account
            </button>
          ) : (
            <>
              <label style={{ display: "block", fontFamily: "Nunito, sans-serif", fontWeight: 600, fontSize: "0.8rem", color: labelColor, marginBottom: "6px" }}>
                Type DELETE to confirm
              </label>
              <input value={deleteConfirmText} onChange={(e) => setDeleteConfirmText(e.target.value)} placeholder="DELETE" style={inputStyle} />

              <label style={{ display: "block", fontFamily: "Nunito, sans-serif", fontWeight: 600, fontSize: "0.8rem", color: labelColor, marginBottom: "6px" }}>Password</label>
              <PasswordInput value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} darkMode={darkMode} style={{ ...inputStyle, marginBottom: "8px" }} />

              {deleteError && (
                <p style={{ color: "#E05555", fontSize: "0.8rem", fontFamily: "Nunito, sans-serif", fontWeight: 600, margin: "6px 0 0 0" }}>{deleteError}</p>
              )}

              <div style={{ display: "flex", gap: "10px", marginTop: "14px" }}>
                <button
                  onClick={() => { setShowDeleteConfirm(false); setDeleteConfirmText(""); setDeletePassword(""); setDeleteError(""); }}
                  style={{
                    flex: 1, padding: "13px",
                    background: "transparent", color: textColor, border: "2px solid rgba(0,0,0,0.1)",
                    borderRadius: "12px", fontFamily: "Nunito, sans-serif",
                    fontSize: "0.9rem", fontWeight: 700, cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteAccount}
                  disabled={deleteLoading}
                  style={{
                    flex: 1, padding: "13px",
                    background: "#E05555", color: "#fff", border: "none",
                    borderRadius: "12px", fontFamily: "Nunito, sans-serif",
                    fontSize: "0.9rem", fontWeight: 700, cursor: deleteLoading ? "not-allowed" : "pointer",
                    opacity: deleteLoading ? 0.7 : 1,
                  }}
                >
                  {deleteLoading ? "..." : "Confirm delete"}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
