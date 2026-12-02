function deleteReason(selection, treeState) {
  const { node, children, canDelete } = selection;
  if (canDelete.allowed) return `Leaf character. Deleting leaves ${treeState.totalNodes - 1} nodes.`;
  switch (canDelete.code) {
    case 'ROOT_PROTECTED': return "The group itself can't be deleted.";
    case 'HAS_CHILDREN': {
      const childrenLabel = children.length === 1 ? 'child' : 'children';
      return `Can't delete: ${node.name} has ${children.length} ${childrenLabel} (${children.map(({ name }) => name).join(', ')}). Only characters with no children can be deleted.`;
    }
    case 'MIN_NODES': return `Can't delete: ${treeState.group.name} must keep at least ${treeState.minNodes} nodes.`;
    default: return canDelete.message;
  }
}

export default function ProfilePanel({ selection, treeState, onShowPath, onEdit, onDelete, canManage, busy }) {
  if (!selection) {
    return (
      <section className="card profile profile--empty" aria-labelledby="profile-heading">
        <h2 id="profile-heading">No Character Selected</h2>
        <p className="muted">Search, click a node, or pick a path.</p>
      </section>
    );
  }

  const { node, path, profile, isRoot, isLeaf, children, canDelete } = selection;
  const parent = path.at(-2);
  const relationship = profile?.relationship && parent ? `${profile.relationship} ${parent.name}` : '';
  const nodeType = isRoot ? 'Group' : isLeaf ? 'Leaf' : `${children.length} ${children.length === 1 ? 'child' : 'children'}`;

  return (
    <section className="card profile" aria-labelledby="profile-heading">
      <p className="profile__label">Selected Character</p>
      <h2 id="profile-heading" className="profile__name">{node.name}</h2>
      <p className="profile__relationship">{relationship}{relationship && ' · '}{nodeType}</p>
      <nav aria-label={`Path from ${treeState.group.name}`} className="profile__path">
        {path.map(({ name }) => name).join(' › ')}
      </nav>
      {profile?.firstAppearance && (
        <dl className="profile__facts"><dt>First Appearance</dt><dd>{profile.firstAppearance}</dd></dl>
      )}
      {profile?.bio && <p className="profile__bio">{profile.bio}</p>}
      <div className="profile__actions">
        <button type="button" className="btn btn--secondary" onClick={onShowPath} disabled={busy}>Show Path</button>
        {canManage && <button type="button" className="btn btn--secondary" onClick={onEdit} disabled={busy}>Edit</button>}
        {canManage && <button type="button" className={`btn btn--danger${canDelete.allowed ? '' : ' is-unavailable'}`}
          onClick={onDelete} aria-disabled={canDelete.allowed ? undefined : true} aria-describedby="delete-reason" disabled={busy}>Delete Node</button>}
      </div>
      {canManage && <p className="reason-box" id="delete-reason">{deleteReason(selection, treeState)}</p>}
    </section>
  );
}
