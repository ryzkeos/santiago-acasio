import { useState } from 'react';

const PLACEHOLDER = '/placeholder-cover.svg';

export default function CoverImage({ product }) {
  const [broken, setBroken] = useState(false);
  const src = product.coverUrl && !broken ? product.coverUrl : PLACEHOLDER;
  return (
    <img
      className="cover-thumb"
      src={src}
      alt={`${product.title} #${product.issueNumber} cover`}
      onError={() => setBroken(true)}
    />
  );
}
