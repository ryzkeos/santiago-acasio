/** Brand mark: a speech balloon on a yellow comic panel. Kept in sync with public/favicon.svg. */
export function LogoMark({ className = 'brand-mark' }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <rect x="2.5" y="2.5" width="43" height="43" rx="10" fill="#FFC83D" stroke="#16193A" strokeWidth="3" />
      <path d="M13 11h22a5 5 0 015 5v10a5 5 0 01-5 5H24l-8 7v-7h-3a5 5 0 01-5-5V16a5 5 0 015-5z"
        fill="#C8102E" stroke="#16193A" strokeWidth="3" strokeLinejoin="round" />
      <rect x="22" y="14.5" width="4" height="9" rx="2" fill="#fff" />
      <circle cx="24" cy="27" r="2.2" fill="#fff" />
    </svg>
  );
}

export default function Logo({ tagline = 'Sales desk' }) {
  return (
    <div className="brand">
      <LogoMark />
      <div className="brand-name">Comic Book Collectors<small>{tagline}</small></div>
    </div>
  );
}
