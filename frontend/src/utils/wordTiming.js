// The speech service gives no word timestamps, so each word of a sentence is given a share of the
// recording's length in proportion to how many letters it has. Close enough to light up the right word.
export function tokenBounds(tokens, duration) {
  const weights = tokens.map((t) => Math.max(Array.from(t).length, 2));
  const total = weights.reduce((a, b) => a + b, 0);
  const start = duration * 0.05;      // a little silence before the voice starts
  const span = duration * 0.9;
  let at = start;
  return weights.map((w) => { const from = at; at += (w / total) * span; return [from, at]; });
}

// Index of the word being spoken at `time`, or -1 before the first and after the last.
export function activeToken(bounds, time) {
  for (let i = 0; i < bounds.length; i++) if (time >= bounds[i][0] && time < bounds[i][1]) return i;
  return -1;
}
