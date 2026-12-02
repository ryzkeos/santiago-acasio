export default function GroupSwitcher({ groups, groupId, onChange, onNewGroup, busy }) {
  return (
    <div className="group-switcher">
      <label className="sr-only" htmlFor="group-select">Group</label>
      <select id="group-select" className="field__control group-switcher__select" value={groupId ?? ''}
        onChange={(event) => onChange(Number(event.target.value))} disabled={busy || !groups.length}>
        {!groups.length && <option value="">No groups available</option>}
        {groups.map(({ id, name, totalNodes }) => <option key={id} value={id}>{name} · {totalNodes} characters</option>)}
      </select>
      <button type="button" className="btn btn--secondary" onClick={onNewGroup} disabled={busy}>+ New group</button>
    </div>
  );
}
