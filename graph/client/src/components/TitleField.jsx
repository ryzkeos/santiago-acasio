import { useId, useState } from 'react';
import { filterCatalog } from '../services/catalog.js';

// A text input with a suggestion list ("combobox"). Picking a suggestion fills in the exact stored title.
export default function TitleField({ id, label, optional = false, value, onChange, catalog }) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const items = filterCatalog(catalog, value);
  const showing = open && items.length > 0;

  function pick(item) {
    onChange(item.title);
    setOpen(false);
    setActive(-1);
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(items.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter' && showing && active >= 0) {
      e.preventDefault();
      pick(items[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div className="field combo">
      <label className="field-label" htmlFor={id}>
        {label}
        {optional && <span className="field-optional"> (optional)</span>}
      </label>
      <input
        id={id}
        className="input"
        value={value}
        maxLength={80}
        autoComplete="off"
        role="combobox"
        aria-expanded={showing}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showing && active >= 0 ? `${listId}-${active}` : undefined}
        placeholder={catalog.length > 0 ? 'Type, or pick from the list' : undefined}
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(-1); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {showing && (
        <ul className="combo-list" id={listId} role="listbox" aria-label={`${label} suggestions`}>
          {items.map((c, i) => (
            // onMouseDown (not onClick) so the input keeps focus and the pick lands before blur closes the list.
            <li
              key={c.key}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`combo-item${i === active ? ' combo-item--active' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); pick(c); }}
            >
              <span className="combo-title">{c.title}</span>
              <span className="combo-meta mono">{c.stores} {c.stores === 1 ? 'store' : 'stores'} · from ₱{c.minPrice}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
