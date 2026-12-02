import GroupSwitcher from '../features/groups/GroupSwitcher.jsx';
import SearchBox from '../features/search/SearchBox.jsx';

export default function Header({ groups, groupId, groupName, onGroupChange, onNewGroup, searchText,
  onSearchChange, onSearch, onChoose, onSuggestions, auth, onOpenAuth, onLogout, busy, ready }) {
  return (
    <header className="workspace-header">
      <h1>Character Pathway</h1>
      <GroupSwitcher groups={groups} groupId={groupId} onChange={onGroupChange} onNewGroup={onNewGroup} busy={busy} />
      <SearchBox key={groupId} groupId={groupId} groupName={groupName} value={searchText} onChange={onSearchChange}
        onSubmit={onSearch} onChoose={onChoose} onSuggestions={onSuggestions} disabled={busy || !ready} />
      <div className="header-auth">
        {auth ? (
          <>
            <span className="header-auth__user" title={auth.username}>Signed In As <strong>{auth.name ?? auth.username}</strong> · {auth.role === 'admin' ? 'Admin' : 'User'}</span>
            <button type="button" className="btn btn--secondary" onClick={onLogout} disabled={busy}>Log Out</button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn--secondary" onClick={(event) => onOpenAuth('login', event.currentTarget)} disabled={busy}>Log In</button>
            <button type="button" className="btn btn--primary" onClick={(event) => onOpenAuth('signup', event.currentTarget)} disabled={busy}>Sign Up</button>
          </>
        )}
      </div>
    </header>
  );
}
