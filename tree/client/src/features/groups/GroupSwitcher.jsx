export default function GroupSwitcher({ groups, groupId, onChange, onNewGroup, busy }) {
  return (
    <div className="group-switcher">
      <label className="sr-only" htmlFor="group-select">Group</label>
      <select id="group-select" className="field__control group-switcher__select" value={groupId ?? ''}
        onChange={(event) => onChange(Number(event.target.value))} disabled={busy || !groups.length}>
        {!groups.length && <option value="">No Groups Available</option>}
        {groups.map(({ id, name, totalNodes }) => <option key={id} value={id}>{name} · {totalNodes} Characters</option>)}
      </select>
      {onNewGroup && <button type="button" className="btn btn--secondary" onClick={onNewGroup} disabled={busy}>+ New Group</button>}
    </div>
  );
}
