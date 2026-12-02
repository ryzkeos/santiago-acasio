// Small stroke icons (24px grid, currentColor). Inline SVG, so no icon package is needed.
function Icon({ className = 'size-5', children }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  );
}

export const CarIcon = (p) => (
  <Icon {...p}>
    <path d="M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11" />
    <rect x="3" y="11" width="18" height="6" rx="2" />
    <path d="M6.5 17v2M17.5 17v2M7 14h.01M17 14h.01" />
  </Icon>
);

export const BikeIcon = (p) => (
  <Icon {...p}>
    <circle cx="5.5" cy="16.5" r="3" />
    <circle cx="18.5" cy="16.5" r="3" />
    <path d="M5.5 16.5L9 9h5l4.5 7.5M14 9l-1-3h-2M9 12.5h6" />
  </Icon>
);

export const BoltIcon = (p) => (
  <Icon {...p}>
    <path d="M13 2L4 14h7l-1 8 9-12h-7z" />
  </Icon>
);

export const LayersIcon = (p) => (
  <Icon {...p}>
    <path d="M12 3L3 8l9 5 9-5-9-5z" />
    <path d="M3 12.5l9 5 9-5M3 16.5l9 5 9-5" />
  </Icon>
);

export const BuildingIcon = (p) => (
  <Icon {...p}>
    <rect x="5" y="3" width="10" height="18" rx="1" />
    <path d="M15 9h4v12h-4M8.5 7h3M8.5 11h3M8.5 15h3" />
  </Icon>
);

export const TicketIcon = (p) => (
  <Icon {...p}>
    <path d="M3 8.5V6h18v2.5a2 2 0 0 0 0 4V18H3v-5.5a2 2 0 0 0 0-4z" />
    <path d="M13 6v12" strokeDasharray="2 2.5" />
  </Icon>
);

export const ExitIcon = (p) => (
  <Icon {...p}>
    <path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M16 8l4 4-4 4M20 12H9" />
  </Icon>
);

export const SearchIcon = (p) => (
  <Icon {...p}>
    <circle cx="11" cy="11" r="6" />
    <path d="M20 20l-4.2-4.2" />
  </Icon>
);

export const CheckIcon = (p) => (
  <Icon {...p}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
);

export const RingIcon = (p) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="6" />
  </Icon>
);

export const ParkingIcon = (p) => (
  <Icon {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
    <path d="M9.5 17V7.5h3.2a2.7 2.7 0 0 1 0 5.4H9.5" />
  </Icon>
);

export const UsersIcon = (p) => (
  <Icon {...p}>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 19c0-3.2 2.7-5 6-5s6 1.8 6 5M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.4c1.8.7 3 2.2 3 4.6" />
  </Icon>
);

// Decorative grid of building windows (header banner and login panel). Draws white; set opacity and fading from className.
export function WindowGrid({ className = '', rows = 6, cols = 16 }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      preserveAspectRatio="xMaxYMid slice"
      viewBox={`0 0 ${cols * 26} ${rows * 16}`}
    >
      {Array.from({ length: rows }).map((_, row) =>
        Array.from({ length: cols }).map((_, col) => (
          <rect key={`${row}-${col}`} x={col * 26 + 4} y={row * 16 + 2} width="20" height="11" rx="1.5" fill="white" />
        ))
      )}
    </svg>
  );
}

export const TrashIcon = (p) => (
  <Icon {...p}>
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
  </Icon>
);
