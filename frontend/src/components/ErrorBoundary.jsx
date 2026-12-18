import { Component } from "react";
import VaakifyMark from "./VaakifyMark";
import { t, setShownLanguage } from "../utils/i18n";

// If any screen crashes while rendering, show this instead of a blank page.
export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error, info) { console.error("Screen crashed:", error, info?.componentStack); }
  restart = () => {
    // A full reload clears whatever bad state caused the crash. Signed-in children land on "Who's continuing".
    window.location.assign("/");
  };
  render() {
    if (!this.state.failed) return this.props.children;
    const lang = this.props.language || "english";
    setShownLanguage(lang);
    return (
      <main className="crash" role="alert">
        <VaakifyMark size={96} />
        <h1>{t(lang, "errorTitle")}</h1>
        <p>{t(lang, "errorBody")}</p>
        <button type="button" onClick={this.restart}>{t(lang, "errorRestart")}</button>
      </main>
    );
  }
}
