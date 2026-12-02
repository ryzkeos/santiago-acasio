const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

export default function Avatar({ name, src, large }) {
  const className = `avatar${large ? ' avatar-lg' : ''}`;
  if (src) return <img className={className} src={src} alt="" />;
  return <span className={className} aria-hidden="true">{initials(name)}</span>;
}
