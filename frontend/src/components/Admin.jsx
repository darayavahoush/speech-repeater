import { useCallback, useEffect, useState } from "react";
import { API_BASE } from "../utils/config";
import "../admin.css";

const KEY = "vaakify_admin_token";
const STATE_LABEL = { paid: "Paying", paid_lapsed: "Lapsed", trial: "In trial", trial_ended: "Trial ended" };

async function call(path, token, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  let body = null;
  try { body = await res.json(); } catch { /* empty body */ }
  return { status: res.status, body };
}

function Stat({ label, value, hint, tone }) {
  return (
    <div className={`adm-card ${tone || ""}`}>
      <div className="adm-num">{value ?? "-"}</div>
      <div className="adm-label">{label}</div>
      {hint ? <div className="adm-hint">{hint}</div> : null}
    </div>
  );
}

function Bars({ rows, label }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="adm-bars" role="img" aria-label={label}>
      {rows.map((r) => (
        <div key={r.date} className="adm-bar-col" title={`${r.date}: ${r.count}`}>
          <div className="adm-bar" style={{ height: `${(r.count / max) * 100}%` }} />
        </div>
      ))}
    </div>
  );
}

function Funnel({ f }) {
  const top = Math.max(1, f.signed_up);
  const rows = [
    ["Signed up", f.signed_up],
    ["Practised at least once", f.practised],
    ["Paid at least once", f.paid],
  ];
  return (
    <div className="adm-funnel">
      {rows.map(([name, n]) => (
        <div key={name} className="adm-frow">
          <div className="adm-fname">{name}</div>
          <div className="adm-ftrack"><div className="adm-ffill" style={{ width: `${(n / top) * 100}%` }} /></div>
          <div className="adm-fn">{n} <span>({Math.round((n / top) * 100)}%)</span></div>
        </div>
      ))}
    </div>
  );
}

function Reminders({ token, info, onDone }) {
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState("");

  const run = async (dry) => {
    setBusy(true); setMsg("");
    const { status, body } = await call("/admin/send-trial-reminders", token, { method: "POST", body: JSON.stringify({ dry_run: dry }) });
    setBusy(false); setConfirming(false);
    if (status !== 200) { setMsg(body?.detail || `Failed (${status})`); return; }
    setMsg(dry ? `${body.would_send} email(s) would be sent.` : `Sent ${body.sent}, failed ${body.failed}.`);
    if (!dry) onDone();
  };

  return (
    <section className="adm-panel">
      <h2>Trial-ending reminders</h2>
      <p className="adm-note">
        Emails parents whose free trial ends within 2 days. Each account is reminded once.
        {" "}<b>{info.due}</b> due now{info.no_email ? `, ${info.no_email} more have no email (phone-only)` : ""}.
      </p>
      {!info.mail_configured && <p className="adm-warn">No email provider is configured on the server yet.</p>}
      <div className="adm-row">
        <button className="adm-btn ghost" disabled={busy} onClick={() => run(true)}>Preview count</button>
        {!confirming ? (
          <button className="adm-btn" disabled={busy || !info.due || !info.mail_configured} onClick={() => setConfirming(true)}>Send now</button>
        ) : (
          <>
            <button className="adm-btn danger" disabled={busy} onClick={() => run(false)}>Yes, send {info.due} email(s)</button>
            <button className="adm-btn ghost" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
          </>
        )}
      </div>
      {msg && <p className="adm-msg" role="status">{msg}</p>}
    </section>
  );
}

function Dashboard({ token, onSignOut }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { status, body } = await call("/admin/stats", token);
        if (!alive) return;
        if (status === 401) { onSignOut(); return; }
        if (status !== 200) { setErr(body?.detail || `Could not load (${status})`); return; }
        setErr(""); setData(body);
      } catch {
        if (alive) setErr("Could not reach the server.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [token, onSignOut, tick]);

  const load = () => { setLoading(true); setTick((n) => n + 1); };

  if (!data) return <p className="adm-center">{err || "Loading..."}</p>;
  const t = data.totals, a = data.activity_7d;
  return (
    <>
      <header className="adm-head">
        <div>
          <h1>Vaakify admin</h1>
          <p className="adm-note">Updated {new Date(data.generated_at).toLocaleString()}. Aggregate numbers only; no children's names.</p>
        </div>
        <div className="adm-row">
          <button className="adm-btn ghost" onClick={load} disabled={loading}>{loading ? "Refreshing..." : "Refresh"}</button>
          <button className="adm-btn ghost" onClick={onSignOut}>Sign out</button>
        </div>
      </header>
      {err && <p className="adm-warn">{err}</p>}

      <div className="adm-grid">
        <Stat label="Paying now" value={t.paid_now} tone="good" hint={`${t.expiring_in_7d} expiring within 7 days`} />
        <Stat label="In free trial" value={t.in_trial} />
        <Stat label="Trial ended, unpaid" value={t.trial_ended_unpaid} tone={t.trial_ended_unpaid ? "warn" : ""} />
        <Stat label="All accounts" value={t.accounts} hint={`${t.ever_paid} have paid at least once`} />
      </div>

      <div className="adm-two">
        <section className="adm-panel"><h2>Conversion funnel</h2><Funnel f={data.funnel} /></section>
        <section className="adm-panel">
          <h2>Last 7 days</h2>
          <p className="adm-big">{a.active_children}<span> children practised</span></p>
          <p className="adm-note">{a.attempts} attempts, {a.success_rate == null ? "no" : `${a.success_rate}%`} successful</p>
          <p className="adm-note">Pictures drawn today: {data.images.generated_today} of {data.images.daily_cap} daily cap</p>
          {Object.keys(data.plans).length > 0 && (
            <p className="adm-note">Plans: {Object.entries(data.plans).map(([k, v]) => `${k} ${v}`).join(", ")}</p>
          )}
        </section>
      </div>

      <section className="adm-panel">
        <h2>Signups, last 30 days</h2>
        <Bars rows={data.signups_30d} label="Signups per day over the last 30 days" />
        <div className="adm-axis"><span>{data.signups_30d[0].date}</span><span>{data.signups_30d[29].date}</span></div>
      </section>

      <div className="adm-two">
        <section className="adm-panel">
          <h2>Practice by language (30 days)</h2>
          {data.languages_30d.length === 0 ? <p className="adm-note">No attempts yet.</p> : (
            <ul className="adm-list">{data.languages_30d.map((l) => <li key={l.label}><span>{l.label}</span><b>{l.count}</b></li>)}</ul>
          )}
        </section>
        <Reminders token={token} info={data.reminders} onDone={load} />
      </div>

      <section className="adm-panel">
        <h2>Recent signups</h2>
        <div className="adm-scroll">
          <table className="adm-table">
            <thead><tr><th>Contact</th><th>Signed up</th><th>Status</th><th>Attempts</th><th>Consent</th></tr></thead>
            <tbody>
              {data.recent_signups.map((r, i) => (
                <tr key={i}>
                  <td>{r.who}</td><td>{r.signed_up}</td>
                  <td><span className={`adm-pill ${r.state}`}>{STATE_LABEL[r.state] || r.state}</span></td>
                  <td>{r.attempts}</td><td>{r.consented ? "Yes" : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function SignIn({ onToken }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!pw || busy) return;
    setBusy(true); setErr("");
    try {
      const { status, body } = await call("/admin/login", null, { method: "POST", body: JSON.stringify({ password: pw }) });
      if (status === 200 && body?.token) { onToken(body.token); return; }
      if (status === 429) setErr(body?.error || "Too many attempts. Try again later.");
      else if (status === 404) setErr("Admin is not enabled on the server.");
      else setErr("Incorrect password.");
    } catch { setErr("Could not reach the server."); }
    finally { setBusy(false); setPw(""); }
  };

  return (
    <form className="adm-login" onSubmit={submit}>
      <h1>Vaakify admin</h1>
      <label htmlFor="adm-pw">Password</label>
      <input id="adm-pw" type="password" autoComplete="current-password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} />
      {err && <p className="adm-warn" role="alert">{err}</p>}
      <button className="adm-btn" disabled={busy || !pw}>{busy ? "Checking..." : "Sign in"}</button>
    </form>
  );
}

export default function Admin() {
  const [token, setToken] = useState(() => sessionStorage.getItem(KEY));

  useEffect(() => {
    document.title = "Vaakify admin";
    const meta = document.createElement("meta");
    meta.name = "robots"; meta.content = "noindex,nofollow";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  const signOut = useCallback(() => { sessionStorage.removeItem(KEY); setToken(null); }, []);
  const accept = (t) => { sessionStorage.setItem(KEY, t); setToken(t); };

  return (
    <main className="adm-root">
      <div className="adm-wrap">{token ? <Dashboard token={token} onSignOut={signOut} /> : <SignIn onToken={accept} />}</div>
    </main>
  );
}
