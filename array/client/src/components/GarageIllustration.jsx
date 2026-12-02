// Login illustration: a three-floor parking garage with cars and one open bay.
// Artwork colours are written as plain fill values on purpose; they are not UI tokens.
const CARS = [
  { x: 88, y: 109, fill: '#F26B5B' },
  { x: 200, y: 109, fill: '#FFC857' },
  { x: 88, y: 177, fill: '#0E6B5C' },
  { x: 146, y: 177, fill: '#34495E' },
  { x: 108, y: 247, fill: '#F26B5B' },
];

export default function GarageIllustration({ className = '' }) {
  return (
    <svg viewBox="0 0 420 320" role="img" aria-label="Illustration of a parking garage with cars on three floors" className={className}>
      <path d="M40 150C30 70 120 20 210 28C310 36 400 80 392 170C386 250 320 300 210 300C110 300 48 250 40 150Z" fill="#DCEEE9" />
      <ellipse cx="205" cy="290" rx="170" ry="10" fill="#A9CFC6" opacity="0.7" />

      {/* Building */}
      <rect x="64" y="62" width="250" height="222" rx="12" fill="#FFFFFF" stroke="#BFDCD5" strokeWidth="2" />
      <rect x="64" y="50" width="250" height="28" rx="10" fill="#0E6B5C" />
      <text x="189" y="70" textAnchor="middle" fontSize="14" fontWeight="800" fill="#FFFFFF" letterSpacing="2">PARKING</text>
      <rect x="76" y="88" width="226" height="48" rx="4" fill="#EAF4F1" />
      <rect x="76" y="156" width="226" height="48" rx="4" fill="#EAF4F1" />
      <rect x="76" y="224" width="226" height="52" rx="4" fill="#EAF4F1" />

      {/* Cars */}
      {CARS.map((c) => (
        <g key={`${c.x}-${c.y}`} transform={`translate(${c.x} ${c.y})`}>
          <rect x="0" y="9" width="56" height="14" rx="5" fill={c.fill} />
          <rect x="12" y="1" width="30" height="13" rx="5" fill={c.fill} />
          <rect x="16" y="4" width="10" height="7" rx="2" fill="#FFFFFF" opacity="0.85" />
          <rect x="29" y="4" width="10" height="7" rx="2" fill="#FFFFFF" opacity="0.85" />
          <circle cx="12" cy="23" r="4" fill="#1B2B2A" />
          <circle cx="44" cy="23" r="4" fill="#1B2B2A" />
        </g>
      ))}

      {/* One open bay */}
      <rect x="236" y="250" width="58" height="26" rx="5" fill="none" stroke="#0E6B5C" strokeWidth="2" strokeDasharray="5 4" />

      {/* P sign and tree */}
      <rect x="346" y="150" width="6" height="130" fill="#0E6B5C" />
      <circle cx="349" cy="140" r="26" fill="#0E6B5C" />
      <text x="349" y="150" textAnchor="middle" fontSize="28" fontWeight="800" fill="#FFFFFF">P</text>
      <rect x="30" y="250" width="5" height="30" fill="#2A5A4F" />
      <circle cx="32" cy="238" r="18" fill="#2E8B73" />
    </svg>
  );
}
