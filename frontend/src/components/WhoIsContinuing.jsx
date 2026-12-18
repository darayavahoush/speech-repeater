import { useState } from "react";
import VaakifyMark from "./VaakifyMark";
import ManasBadge from "./ManasBadge";
import { getAccounts, forgetAccount } from "../utils/accounts";
import { SoundWave, Cast } from "./AuthAside";
import "../auth.css";

const CSS = `
@keyframes who-fade-up { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
@keyframes who-wiggle { 0%,100% { transform: rotate(0deg); } 25% { transform: rotate(-2deg); } 75% { transform: rotate(2deg); } }
.who-card { animation: who-fade-up 0.45s ease both; }
.who-managing .who-avatar { animation: who-wiggle 0.5s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .who-card, .who-managing .who-avatar { animation: none; } .who-card { transition: none; } }
`;

function PencilIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
  );
}

function TrashIcon({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}

export default function WhoIsContinuing({ onPick, onAddAccount, onBack }) {
  const [accounts, setAccounts] = useState(getAccounts);
  const [managing, setManaging] = useState(false);

  const remove = (a) => {
    forgetAccount(a.account_id);
    const next = getAccounts();
    setAccounts(next);
    if (next.length === 0) setManaging(false);
  };

  return (
    <div role="main" className="who-page">
      <style>{CSS}</style>
      <SoundWave className="hp-wave" />

      {onBack && <button className="who-back" onClick={onBack}>← Home</button>}

      <div className="who-main">
      <VaakifyMark className="who-logo" size={72} />
      <h1 className="who-title">{managing ? "Manage profiles" : "Who's continuing?"}</h1>
      <p className="who-sub">{managing ? "Pick a profile to remove it from this device." : "Pick your profile to jump back in."}</p>

      <div className="who-row">
        {accounts.map((a, i) => (
          <button
            key={a.account_id}
            className={`who-card${managing ? " who-managing" : ""}`}
            style={{ animationDelay: `${i * 70}ms` }}
            aria-label={managing ? `Remove ${a.name}` : `Continue as ${a.name}`}
            onClick={() => (managing ? remove(a) : onPick(a))}
          >
            <div className="who-avatar" style={{ background: `linear-gradient(145deg, ${a.color || "#E8825A"}, ${a.color || "#E8825A"}CC)` }}>
              {(a.name || "?").trim().charAt(0).toUpperCase()}
              {managing && (
                <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}>
                  <TrashIcon />
                </div>
              )}
            </div>
            <span className="who-name">{a.name}</span>
          </button>
        ))}

        {!managing && (
          <button className="who-card add" style={{ animationDelay: `${accounts.length * 70}ms` }} aria-label="Add account" onClick={onAddAccount}>
            <div className="who-avatar">+</div>
            <span className="who-name">Add account</span>
          </button>
        )}
      </div>

      {accounts.length > 0 && (
        <button className={`who-manage${managing ? " on" : ""}`} onClick={() => setManaging((m) => !m)}>
          {!managing && <PencilIcon />}
          {managing ? "Done" : "Manage profiles"}
        </button>
      )}

      <p className="who-note">
        {managing
          ? "Your account and progress are not deleted."
          : "You'll enter your password after picking a profile, so your progress stays private."}
      </p>

      <ManasBadge style={{ position: "relative", zIndex: 1, marginTop: "clamp(10px, 2dvh, 20px)" }} />
      </div>
      <Cast all />
    </div>
  );
}
