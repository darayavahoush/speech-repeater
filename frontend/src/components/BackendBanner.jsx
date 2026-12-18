import { useBackendStatus, retryBackend } from "../utils/backendWatch";
import { t, useShownLanguage } from "../utils/i18n";

// Slim bar at the top while the backend is starting up, unreachable, or the device is offline.
// Sits outside <App> (like the Calm button), so it reads the language from the shared store.
export default function BackendBanner() {
  const status = useBackendStatus();
  const lang = useShownLanguage();
  if (status === "ok") return null;
  const key = status === "waking" ? "netWaking" : status === "offline" ? "netOffline" : "netDown";
  return (
    <div className={`net-banner net-${status}`} role="status" aria-live="polite">
      <span>{t(lang, key)}</span>
      {status === "down" && (
        <button type="button" onClick={retryBackend}>{t(lang, "netRetry")}</button>
      )}
    </div>
  );
}
