import { useEffect, useRef, useState } from 'react';
import { suggest } from '../../services/api.js';

function MatchName({ name, query }) {
  const start = name.toLowerCase().indexOf(query);
  if (start < 0) return name;
  const end = start + query.length;
  return <>{name.slice(0, start)}<span>{name.slice(start, end)}</span>{name.slice(end)}</>;
}

export default function SearchBox({ groupId, groupName, value, onChange, onSubmit, onChoose, onSuggestions, disabled }) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState(null);
  const [active, setActive] = useState(-1);
  const blurTimer = useRef(null);
  const activeOption = useRef(null);
  const popup = open && !disabled && result?.value === value ? result.data : null;
  const option = popup?.matches[active];

  useEffect(() => {
    if (!open || disabled || !value.trim()) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await suggest(groupId, value, controller.signal);
        if (!controller.signal.aborted) {
          setResult({ value, data });
          onSuggestions(data);
        }
      } catch {
        if (!controller.signal.aborted) setResult(null);
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [groupId, value, open, disabled, onSuggestions]);

  useEffect(() => () => clearTimeout(blurTimer.current), []);
  useEffect(() => {
    const item = activeOption.current;
    if (!item) return;
    const list = item.parentElement;
    const optionBounds = item.getBoundingClientRect();
    const listBounds = list.getBoundingClientRect();
    if (optionBounds.top < listBounds.top) list.scrollTop += optionBounds.top - listBounds.top;
    else if (optionBounds.bottom > listBounds.bottom) list.scrollTop += optionBounds.bottom - listBounds.bottom;
  }, [option]);

  function close() {
    clearTimeout(blurTimer.current);
    setOpen(false);
    setActive(-1);
    setResult(null);
  }

  function choose(name) {
    close();
    onChoose(name);
  }

  function handleKey(event) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      close();
    } else if (event.key === 'Enter' && option) {
      event.preventDefault();
      choose(option.name);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!value.trim()) return;
      event.preventDefault();
      setOpen(true);
      const length = popup?.matches.length ?? 0;
      if (length) setActive((index) => {
        if (event.key === 'ArrowDown') return (index + 1) % length;
        return index <= 0 ? length - 1 : index - 1;
      });
    }
  }

  return (
    <form className="search-box" role="search" onSubmit={(event) => { close(); onSubmit(event); }}>
      <label className="sr-only" htmlFor="character-search">Search characters{groupName ? ` in ${groupName}` : ''}</label>
      <div className="search-box__field">
        <span className="search-box__icon" aria-hidden="true" />
        <input id="character-search" className="field__control" type="search" placeholder="Search Characters…"
          role="combobox" aria-expanded={Boolean(popup?.matches.length)} aria-controls="search-suggestions" aria-autocomplete="list"
          aria-activedescendant={option ? `search-option-${option.id}` : undefined}
          value={value} onChange={(event) => {
            setActive(-1);
            setResult(null);
            setOpen(true);
            onChange(event.target.value);
          }} onFocus={() => { clearTimeout(blurTimer.current); setOpen(true); }}
          onBlur={() => { blurTimer.current = setTimeout(close, 100); }} onKeyDown={handleKey}
          autoComplete="off" disabled={disabled} data-dialog-return-focus />
        <div className="search-popover" hidden={!popup}>
          <ul role="listbox" id="search-suggestions" aria-label="Character suggestions">
            {popup?.matches.map(({ id, name, path }, index) => (
              <li key={id} id={`search-option-${id}`} role="option" aria-selected={index === active}
                ref={index === active ? activeOption : undefined}
                onMouseDown={(event) => event.preventDefault()} onClick={() => choose(name)}>
                <strong><MatchName name={name} query={popup.query} /></strong>
                <span className="search-popover__path">{path.map((ref) => ref.name).join(' › ')}</span>
              </li>
            ))}
          </ul>
          {popup && <p role="status" className="search-popover__footer">{popup.totalMatches
            ? `${popup.totalMatches} ${popup.totalMatches === 1 ? 'match' : 'matches'} · DFS checked ${popup.visitedCount} nodes · ↑↓ to choose · Enter to open`
            : `No characters match "${popup.query}".`}</p>}
        </div>
      </div>
      <button className="btn btn--primary" disabled={disabled}>Search</button>
    </form>
  );
}
