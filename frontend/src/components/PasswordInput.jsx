import { useState } from "react";

export default function PasswordInput({ style = {}, darkMode = false, ...props }) {
  const [show, setShow] = useState(false);
  const { marginBottom, ...inputStyle } = style;
  const iconColor = darkMode ? "#B08F7A" : "#9A7A6A";

  return (
    <div style={{ position: "relative", width: "100%", marginBottom }}>
      <input
        {...props}
        type={show ? "text" : "password"}
        style={{ ...inputStyle, marginBottom: 0, paddingRight: "46px" }}
      />
      <button
        type="button"
        onClick={() => setShow((prev) => !prev)}
        aria-label={show ? "Hide password" : "Show password"}
        title={show ? "Hide password" : "Show password"}
        style={{
          position: "absolute",
          right: "12px",
          top: "50%",
          transform: "translateY(-50%)",
          background: "none",
          border: "none",
          padding: "4px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: iconColor,
          cursor: "pointer",
        }}
      >
        {show ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
            <line x1="1" y1="1" x2="23" y2="23" />
          </svg>
        ) : (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}
