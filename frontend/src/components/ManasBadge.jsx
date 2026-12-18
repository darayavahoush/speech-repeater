import manasLogo from "../assets/images/manas-learning.webp";
import "../auth.css";

// "A Manas Learning initiative": cream badge so the black Manas wordmark reads on dark screens.
export default function ManasBadge({ style }) {
  return (
    <a className="hp-parent" style={style} href="https://manaslearning.com" target="_blank" rel="noopener" aria-label="A Manas Learning initiative">
      <img src={manasLogo} alt="Manas Learning" />
      <span>A Manas Learning<br />initiative</span>
    </a>
  );
}
