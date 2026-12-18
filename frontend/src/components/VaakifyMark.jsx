import { useId } from "react";

// Filled, coloured Vaakify mark: crescent moon + voice waveform + sparkle,
// in the same coral -> gold -> green -> teal gradient as the main buttons.
export default function VaakifyMark({ size = 44, className, style }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={className} style={style} width={size} height={size} viewBox="5 6 56 54" role="img" aria-label="Vaakify" fill="none">
      <defs>
        <linearGradient id={`m${id}`} x1="8" y1="54" x2="56" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#E8825A" />
          <stop offset="0.38" stopColor="#E8B84B" />
          <stop offset="0.72" stopColor="#6BBF7A" />
          <stop offset="1" stopColor="#4ABFBF" />
        </linearGradient>
        <linearGradient id={`w${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFF3D2" />
          <stop offset="1" stopColor="#F3D27A" />
        </linearGradient>
      </defs>
      <path d="M33.73 11.51 A22 22 0 1 0 48.12 43.89 A18 18 0 0 1 33.73 11.51 Z" fill={`url(#m${id})`} />
      <path d="M12 33 H19 L23 24 L28 42 L33 20 L38 44 L42 29 L45 33 H51" stroke="#2B201D" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 33 H19 L23 24 L28 42 L33 20 L38 44 L42 29 L45 33 H51" stroke={`url(#w${id})`} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M51 11 Q51.7 17 58 17.7 Q51.7 18.4 51 25 Q50.3 18.4 44 17.7 Q50.3 17 51 11 Z" fill="#F3D27A" />
    </svg>
  );
}
