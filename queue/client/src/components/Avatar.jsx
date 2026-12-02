const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

export default function Avatar({ name, large }) {
  return <span className={`avatar${large ? ' avatar-lg' : ''}`} aria-hidden="true">{initials(name)}</span>;
}
