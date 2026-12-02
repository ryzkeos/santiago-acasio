import { useState } from 'react';

// Pastel blocks from mockup D, picked by id so a comic keeps its color when it has no cover.
const COLORS = ['#F2C6C2', '#C9D6EA', '#F4DEB3', '#C5DED4', '#D9CCEB', '#C9CFD8', '#F3D0BF', '#EFC9D8'];
const coverColor = (id) => COLORS[(id - 1) % COLORS.length];

// A comic's cover image; the pastel block shows when there is none or it fails to load.
// className sets size and corners; children (e.g. the stack badge) sit on top.
export default function Cover({ comic, className = '', children }) {
  const [broken, setBroken] = useState(false);
  const src = !broken && comic.cover_image;

  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: coverColor(comic.id) }}>
      {src && (
        <img
          src={src}
          alt={`Cover of ${comic.title}`}
          loading="lazy"
          onError={() => setBroken(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
      {children}
    </div>
  );
}
