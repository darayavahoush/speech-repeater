import VaakifyMark from "./VaakifyMark";

// Shown while a screen's code loads. It fades in only after a short delay (calm.css), so
// quick loads show nothing and slow ones show the brand instead of a blank page.
// No words on purpose: the app is used in English, Hindi and Kannada.
export default function Splash() {
  return (
    <div className="splash" role="status" aria-label="Loading Vaakify">
      <VaakifyMark className="splash-mark" size={120} />
      <div className="splash-bars" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ "--i": i }} />)}
      </div>
    </div>
  );
}
