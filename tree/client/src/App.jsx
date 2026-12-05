import { useCallback, useEffect, useRef, useState } from 'react';
import Header from './components/Header.jsx';
import StatusBar from './components/StatusBar.jsx';
import AddForm from './features/add/AddForm.jsx';
import PendingPanel from './features/approvals/PendingPanel.jsx';
import AuthDialog from './features/auth/AuthDialog.jsx';
import NewGroupDialog from './features/groups/NewGroupDialog.jsx';
import HowItWorks from './features/how/HowItWorks.jsx';
import DeleteDialog from './features/profile/DeleteDialog.jsx';
import EditDialog from './features/profile/EditDialog.jsx';
import ProfilePanel from './features/profile/ProfilePanel.jsx';
import RelatePanel from './features/relate/RelatePanel.jsx';
import SummaryPanel from './features/summary/SummaryPanel.jsx';
import TreeView from './features/tree/TreeView.jsx';
import {
  CLIENT_MESSAGES as messages, addCharacter, approveProposal, listProposals, rejectProposal, cleanName, createGroup, deleteCharacter, getPath, getTree,
  listGroups, login, logout, me, relate, searchCharacter, signup, updateCharacter,
} from './services/api.js';
import './styles/tokens.css';
import './styles/app.css';

const INITIAL_STATUS = { tone: 'info', message: 'Search to begin.' };
const EMPTY_ADD = { name: '', parentName: '', relationship: '', firstAppearance: '', bio: '' };
const joinPath = (path) => path.map(({ name }) => name).join(' › ');
const DFS_COST = [['Time', 'O(N)'], ['Space', 'O(H)']];

function saveSession(auth) {
  if (auth) {
    sessionStorage.setItem('cp_token', auth.token);
    sessionStorage.setItem('cp_user', auth.username);
    sessionStorage.setItem('cp_name', auth.name ?? auth.username);
    sessionStorage.setItem('cp_role', auth.role ?? 'user');
  } else {
    sessionStorage.removeItem('cp_token');
    sessionStorage.removeItem('cp_user');
    sessionStorage.removeItem('cp_name');
    sessionStorage.removeItem('cp_role');
  }
}

function writeGroupUrl(id) {
  const url = new URL(window.location.href);
  url.searchParams.set('group', id);
  window.history.replaceState(window.history.state, '', url);
}

function addErrorField(code, values) {
  if (['NAME_REQUIRED', 'INVALID_NAME', 'DUPLICATE_NAME'].includes(code)) return 'name';
  if (['PARENT_REQUIRED', 'NOT_FOUND'].includes(code)) return 'parentName';
  if (code === 'INVALID_PROFILE') {
    if (values.relationship.trim().length > 60) return 'relationship';
    if (values.firstAppearance.trim().length > 60) return 'firstAppearance';
    if (values.bio.trim().length > 280) return 'bio';
    return 'relationship';
  }
}

export default function App() {
  const [groups, setGroups] = useState([]);
  const [groupId, setGroupId] = useState(null);
  const [treeState, setTreeState] = useState(null);
  const [selection, setSelection] = useState(null);
  const [highlightPath, setHighlightPath] = useState([]);
  const [relationship, setRelationship] = useState(null);
  const [relateError, setRelateError] = useState(null);
  const [how, setHow] = useState(null);
  const [howOpen, setHowOpen] = useState(() => localStorage.getItem('cp_how_open') === 'true');
  const [status, setStatus] = useState(INITIAL_STATUS);
  const [auth, setAuth] = useState(null);
  const [proposals, setProposals] = useState([]);
  const admin = auth?.role === 'admin';
  const [dialog, setDialog] = useState(null);
  const [dialogError, setDialogError] = useState('');
  const [searchText, setSearchText] = useState('');
  const [add, setAdd] = useState(EMPTY_ADD);
  const [addMoreOpen, setAddMoreOpen] = useState(false);
  const [addErrors, setAddErrors] = useState({});
  const [initializing, setInitializing] = useState(true);
  const [working, setWorking] = useState(false);
  const workingRef = useRef(false);
  const pendingAction = useRef(null);
  const busy = initializing || working;

  useEffect(() => {
    let active = true;

    async function loadWorkspace() {
      try {
        const entries = await listGroups();
        if (!active) return;
        setGroups(entries);
        const requested = Number(new URLSearchParams(window.location.search).get('group'));
        const selected = entries.find(({ id }) => id === requested) ?? entries[0];
        if (!selected) {
          setStatus({ tone: 'info', message: 'No groups are available.' });
          return;
        }
        setGroupId(selected.id);
        writeGroupUrl(selected.id);
        const state = await getTree(selected.id);
        if (active) setTreeState(state);
      } catch (error) {
        if (active) setStatus({ tone: 'error', message: error.message });
      }
    }

    async function restoreSession() {
      const token = sessionStorage.getItem('cp_token');
      if (!token) return;
      try {
        const { username, name, role } = await me(token);
        if (!active) return;
        const restored = { token, username, name, role };
        saveSession(restored);
        setAuth(restored);
      } catch (error) {
        if (active && error.status === 401) saveSession(null);
      }
    }

    Promise.all([loadWorkspace(), restoreSession()]).finally(() => {
      if (active) setInitializing(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!admin || !groupId) {
      setProposals([]);
      return;
    }
    listProposals(groupId, auth.token).then((result) => setProposals(result.proposals)).catch(() => {});
  }, [admin, groupId, auth?.token]);

  function report(tone, message, detail) {
    setStatus({ tone, message, detail });
  }

  async function run(action) {
    if (initializing || workingRef.current) return;
    workingRef.current = true;
    setWorking(true);
    try {
      await action();
    } catch (error) {
      report('error', error.message);
    } finally {
      workingRef.current = false;
      setWorking(false);
    }
  }

  function toggleHow() {
    localStorage.setItem('cp_how_open', String(!howOpen));
    setHowOpen(!howOpen);
  }

  function switchGroup(id) {
    if (id === groupId) return;
    run(async () => {
      applyGroup(await getTree(id));
      setStatus(INITIAL_STATUS);
    });
  }

  function applyGroup(state) {
    setGroupId(state.group.id);
    writeGroupUrl(state.group.id);
    setTreeState(state);
    setSelection(null);
    setHighlightPath([]);
    setRelationship(null);
    setRelateError(null);
    setHow(null);
    setSearchText('');
    setAdd(EMPTY_ADD);
    setAddErrors({});
    setAddMoreOpen(false);
  }

  async function select(name, { showSearch = true } = {}) {
    const result = await searchCharacter(groupId, name);
    setSelection(result.found ? result : null);
    if (result.found) {
      setAdd((values) => ({ ...values, parentName: result.node.name }));
      setAddErrors((errors) => ({ ...errors, parentName: undefined }));
    }
    if (showSearch) {
      setHighlightPath([]);
      const { visitOrder, visitedCount, totalNodes } = result;
      setHow({
        operation: 'Search', algorithm: 'Recursive depth-first search (pre-order)', visitOrder,
        rows: [['Visited', result.found ? `${visitedCount} of ${totalNodes} characters, found on visit ${visitedCount}` : `all ${totalNodes} characters, no match`]],
        cost: [['Time', 'O(N)'], ['Space', 'O(H) recursion'], ['Tree', `${treeState.totalNodes} Characters · ${treeState.paths.length} Paths`]],
      });
      report(result.found ? 'success' : 'error', result.found ? messages.FOUND : messages.NOT_FOUND);
    }
    return result;
  }

  function submitSearch(event) {
    event.preventDefault();
    if (!cleanName(searchText)) return report('error', messages.NAME_REQUIRED);
    run(() => select(searchText));
  }

  const showSuggestions = useCallback(({ query, totalMatches, visitedCount }) => {
    if (workingRef.current) return;
    setHow({
      operation: 'Suggest',
      algorithm: 'Pre-order DFS collects matching names and their root paths, then ranks matches by name prefix, word prefix, and substring.',
      rows: [['Query', query], ['Matches', totalMatches], ['Visited', `${visitedCount} characters`]],
      cost: [['Time', 'O(N·k + M·H)'], ['Space', 'O(H + M·H)']],
    });
  }, []);

  function clickNode(name) {
    run(() => {
      setSearchText(name);
      return select(name);
    });
  }

  function showPath() {
    if (!selection) return report('error', messages.NO_SELECTION);
    run(async () => {
      const { path, visitOrder } = await getPath(groupId, selection.node.name);
      const detail = joinPath(path);
      setHighlightPath(path);
      setHow({
        operation: 'Show Path', algorithm: 'Recursive DFS with backtracking (push on enter, pop on dead end)',
        visitOrder, rows: [['Path', detail]], cost: DFS_COST,
      });
      report('success', messages.PATH, detail);
    });
  }

  function chooseSummary(path, index) {
    run(async () => {
      const { found } = await select(path.at(-1).name, { showSearch: false });
      if (!found) {
        setHighlightPath([]);
        report('error', messages.NOT_FOUND);
        return;
      }
      const detail = joinPath(path);
      setHighlightPath(path);
      setHow({
        operation: 'Summary Path', algorithm: 'getAllPaths(): DFS, copy the path at every leaf, then backtrack',
        rows: [[`Path ${index + 1} Of ${treeState.paths.length}`, detail]], cost: [['Time', 'O(N + P)'], ['Space', 'O(H) + output']],
      });
      report('success', messages.PATH, detail);
    });
  }

  function compare(a, b) {
    run(async () => {
      setRelateError(null);
      setRelationship(null);
      setHighlightPath((current) => current === relationship?.route ? [] : current);
      try {
        const result = await relate(groupId, a, b);
        setRelationship(result);
        setHighlightPath(result.route);
        setHow({
          operation: 'Relate',
          algorithm: 'Two DFS searches build root paths for A and B; their longest common prefix ends at the lowest common ancestor (LCA).',
          rows: [['Path A', joinPath(result.pathA)], ['Path B', joinPath(result.pathB)], ['Visited', `${result.visitedCount} character visits`]],
          cost: DFS_COST,
        });
        report('success', messages.RELATED);
      } catch (error) {
        setRelateError(error);
        report('error', error.message);
      }
    });
  }

  function openAuth(mode, trigger, resume = null) {
    pendingAction.current = resume;
    setDialogError('');
    setDialog({ type: 'auth', mode, trigger });
  }

  function closeDialog() {
    pendingAction.current = null;
    setDialog(null);
    setDialogError('');
  }

  function requireSession(trigger, resume) {
    if (auth) return true;
    openAuth('login', trigger, resume);
    report('info', messages.UNAUTHORIZED);
    return false;
  }

  function handleExpired(error, trigger, resume) {
    if (error.status !== 401) return false;
    saveSession(null);
    setAuth(null);
    openAuth('login', trigger, resume);
    setDialogError(error.message);
    report('error', error.message);
    return true;
  }

  function submitAuth(mode, username, password) {
    if (!username.trim() || !password.trim()) return setDialogError(messages.CREDENTIALS_REQUIRED);
    setDialogError('');
    run(async () => {
      let session;
      try {
        session = await (mode === 'signup' ? signup : login)(username, password);
      } catch (error) {
        setDialogError(error.message);
        return;
      }
      const resume = pendingAction.current;
      saveSession(session);
      setAuth(session);
      closeDialog();
      report('success', mode === 'signup' ? `Welcome, ${session.username}.` : `Logged in as ${session.username}.`);
      if (resume) await resume(session.token);
    });
  }

  function signOut() {
    run(async () => {
      await logout(auth.token).catch(() => {});
      saveSession(null);
      setAuth(null);
      report('info', messages.LOGGED_OUT);
    });
  }

  function newGroup(event) {
    const trigger = event.currentTarget;
    if (requireSession(trigger, () => openNewGroup(trigger))) openNewGroup(trigger);
  }

  function openNewGroup(trigger, draft) {
    setDialogError(null);
    setDialog({ type: 'newGroup', trigger, draft });
  }

  function submitNewGroup(body) {
    const { trigger } = dialog;
    setDialogError(null);
    run(async () => {
      let state;
      try {
        state = await createGroup(body, auth.token);
      } catch (error) {
        if (handleExpired(error, trigger, () => openNewGroup(trigger, body))) return;
        setDialogError(error);
        report('error', error.message);
        return;
      }
      let refreshError;
      try {
        setGroups(await listGroups());
      } catch (error) {
        refreshError = error.message;
        setGroups((current) => [...current, { ...state.group, totalNodes: state.totalNodes }]
          .sort((a, b) => a.name.localeCompare(b.name)));
      }
      applyGroup(state);
      closeDialog();
      setHow({
        operation: 'New Group',
        algorithm: 'buildGroup(): addNode() per row on a new tree (DFS duplicate + parent checks), then saved in one transaction',
        rows: [['Group', state.group.name], ['Characters', state.totalNodes]],
        cost: [['Time', 'R rows × O(N)'], ['Space', 'O(N)']],
      });
      report('success', messages.GROUP_CREATED, refreshError);
    });
  }

  function changeAdd(key, value) {
    setAdd((values) => ({ ...values, [key]: value }));
    setAddErrors((errors) => ({ ...errors, [key]: undefined }));
  }

  async function confirmMutation(message, name) {
    const [groupRefresh, profileRefresh] = await Promise.allSettled([
      listGroups().then(setGroups),
      name && select(name, { showSearch: false }),
    ]);
    if (name && !profileRefresh.value?.found) {
      setSelection(null);
      report('success', message, `Could not refresh the character details. Search for ${name} to reload them.`);
      return;
    }
    report('success', message, groupRefresh.reason?.message);
  }

  async function performAdd(token, values, trigger) {
    setAddErrors({});
    let result;
    try {
      result = await addCharacter(groupId, values, token);
    } catch (error) {
      if (handleExpired(error, trigger, (nextToken) => performAdd(nextToken, values, trigger))) return;
      const field = addErrorField(error.code, values);
      if (field) {
        setAddErrors({ [field]: error.message });
        if (field === 'firstAppearance' || field === 'bio') setAddMoreOpen(true);
      }
      report('error', error.message);
      return;
    }
    if (result.pending) {
      setAdd({ ...EMPTY_ADD, parentName: values.parentName });
      setAddMoreOpen(false);
      report('success', messages.PROPOSED);
      return;
    }
    setTreeState(result);
    setSelection(null);
    setHighlightPath(result.path);
    setHow({
      operation: 'Add Character', algorithm: 'DFS duplicate check → DFS parent search → push into parent.children',
      rows: [['New Character', result.node.name], ['Parent', result.path.at(-2).name]], cost: DFS_COST,
    });
    setAdd({ ...EMPTY_ADD, parentName: result.node.name });
    setAddMoreOpen(false);
    await confirmMutation(messages.ADDED, result.node.name);
  }

  function submitAdd(event) {
    event.preventDefault();
    const trigger = event.nativeEvent.submitter ?? document.activeElement;
    const field = !cleanName(add.name) ? 'name' : !cleanName(add.parentName) ? 'parentName' : null;
    if (field) {
      const message = field === 'name' ? messages.NAME_REQUIRED : messages.PARENT_REQUIRED;
      setAddErrors({ [field]: message });
      report('error', message);
      return;
    }
    const resume = (token) => performAdd(token, add, trigger);
    if (requireSession(trigger, resume)) run(() => resume(auth.token));
  }

  function decide(proposalId, approve) {
    run(async () => {
      try {
        const result = await (approve ? approveProposal : rejectProposal)(groupId, proposalId, auth.token);
        setProposals(result.proposals);
        if (!approve) return report('success', messages.REJECTED);
        setTreeState(result);
        await confirmMutation(messages.APPROVED, result.node.name);
      } catch (error) {
        report('error', error.message);
      }
    });
  }

  function openEdit(trigger, draft) {
    setDialogError('');
    setDialog({ type: 'edit', trigger, draft });
  }

  function clickEdit(event) {
    if (!selection) return report('error', messages.NO_SELECTION);
    const trigger = event.currentTarget;
    if (requireSession(trigger, () => openEdit(trigger))) openEdit(trigger);
  }

  function saveEdit(patch) {
    const { trigger } = dialog;
    const originalName = selection.node.name;
    setDialogError('');
    run(async () => {
      let result;
      try {
        result = await updateCharacter(groupId, originalName, patch, auth.token);
      } catch (error) {
        if (handleExpired(error, trigger, () => openEdit(trigger, patch))) return;
        setDialogError(error.message);
        report('error', error.message);
        return;
      }
      setTreeState(result);
      setHighlightPath([]);
      const renamed = originalName !== result.node.name;
      if (renamed) setRelationship(null);
      let algorithm = 'DFS search for the character, then update the profile';
      if (renamed) {
        algorithm = originalName.toLowerCase() === result.node.name.toLowerCase()
          ? 'DFS search for the character, then rename in place'
          : 'DFS duplicate check, then rename in place';
      }
      setHow({
        operation: 'Edit', algorithm,
        rows: renamed ? [['Old → New', `${originalName} → ${result.node.name}`]] : [['Character', result.node.name]], cost: DFS_COST,
      });
      await confirmMutation(messages.UPDATED, result.node.name);
      closeDialog();
    });
  }

  function openDelete(trigger) {
    if (!selection.canDelete.allowed) return report('error', selection.canDelete.message);
    setDialog({ type: 'delete', trigger });
  }

  function clickDelete(event) {
    if (!selection) return report('error', messages.NO_SELECTION);
    const trigger = event.currentTarget;
    if (requireSession(trigger, () => openDelete(trigger))) openDelete(trigger);
  }

  function confirmDelete() {
    const { trigger } = dialog;
    run(async () => {
      let result;
      try {
        result = await deleteCharacter(groupId, selection.node.name, auth.token);
      } catch (error) {
        if (handleExpired(error, trigger, () => openDelete(trigger))) return;
        closeDialog();
        report('error', error.message);
        return;
      }
      await confirmMutation(messages.DELETED);
      closeDialog();
      setTreeState(result);
      setSelection(null);
      setHighlightPath([]);
      setRelationship(null);
      setAdd((values) => ({ ...values, parentName: values.parentName === result.deleted.name ? '' : values.parentName }));
      setHow({
        operation: 'Delete Character', algorithm: 'DFS path to the node → root, leaf and size checks → remove from parent.children',
        rows: [['Deleted', result.deleted.name], ['Characters Now', result.totalNodes]], cost: DFS_COST,
      });
    });
  }

  const groupName = treeState?.group.name ?? groups.find(({ id }) => id === groupId)?.name;

  return (
    <div className="workspace">
      <Header groups={groups} groupId={groupId} groupName={groupName} onGroupChange={switchGroup} onNewGroup={admin ? newGroup : null}
        searchText={searchText} onSearchChange={setSearchText} onSearch={submitSearch} onChoose={clickNode}
        onSuggestions={showSuggestions} auth={auth}
        onOpenAuth={openAuth} onLogout={signOut} busy={busy} ready={Boolean(treeState)} />
      <main className="workspace-body">
        <div className="workspace-main">
          <section className="card tree-card" aria-labelledby="tree-heading" aria-busy={!treeState && busy}>
            <div className="card-heading tree-card__heading">
              <div>
                <h2 id="tree-heading">{groupName ? `${groupName} Tree` : 'Character Tree'}</h2>
                {treeState && <p className="tree-card__count muted"><strong>{treeState.totalNodes}</strong> {treeState.totalNodes === 1 ? 'Character' : 'Characters'}</p>}
              </div>
              <ul className="tree-legend" aria-label="Tree legend">
                <li><span className="legend-icon legend-icon--root" />Group</li>
                <li><span className="legend-icon" />Character</li>
                <li><span className="legend-icon legend-icon--selected" />Selected</li>
                <li><span className="legend-icon legend-icon--path" />Path</li>
              </ul>
            </div>
            {treeState ? <TreeView key={treeState.group.id} tree={treeState.tree} selectedId={selection?.node.id} highlightPath={highlightPath}
              onNodeClick={clickNode} busy={busy} /> : <p className="tree-card__notice muted">{busy ? 'Loading tree…' : 'No tree to display.'}</p>}
          </section>
          <div className="workspace-summary">
            {treeState && <SummaryPanel groupName={groupName} paths={treeState.paths} highlightPath={highlightPath}
              onSelect={chooseSummary} busy={busy} />}
            {treeState && <RelatePanel key={groupId} result={relationship} error={relateError} onCompare={compare}
              onClearError={(field) => { if (relateError?.field === field) setRelateError(null); }} busy={busy} />}
          </div>
          <HowItWorks how={how} open={howOpen} onToggle={toggleHow} />
        </div>
        <aside className="workspace-aside" aria-label="Character details and editing">
          <ProfilePanel selection={selection} treeState={treeState} onShowPath={showPath} onEdit={clickEdit} onDelete={clickDelete} canManage={admin} busy={busy} />
          {admin && <PendingPanel proposals={proposals} onApprove={(id) => decide(id, true)} onReject={(id) => decide(id, false)} busy={busy} />}
          <AddForm tree={treeState?.tree} values={add} onChange={changeAdd} onSubmit={submitAdd} moreOpen={addMoreOpen}
            onToggleMore={() => setAddMoreOpen(!addMoreOpen)} fieldErrors={addErrors} signedIn={Boolean(auth)} admin={admin} busy={busy} />
        </aside>
      </main>
      <StatusBar status={status} />
      {dialog?.type === 'auth' && <AuthDialog mode={dialog.mode} onModeChange={(mode) => {
        setDialogError('');
        setDialog({ ...dialog, mode });
      }} onClose={closeDialog} onSubmit={submitAuth} error={dialogError} busy={working} trigger={dialog.trigger} />}
      {dialog?.type === 'edit' && <EditDialog selection={selection} draft={dialog.draft} onClose={closeDialog} onSave={saveEdit}
        error={dialogError} busy={working} trigger={dialog.trigger} />}
      {dialog?.type === 'delete' && <DeleteDialog name={selection.node.name} groupName={groupName} totalNodes={treeState.totalNodes}
        onClose={closeDialog} onConfirm={confirmDelete} busy={working} trigger={dialog.trigger} />}
      {dialog?.type === 'newGroup' && <NewGroupDialog draft={dialog.draft} error={dialogError} busy={working}
        onClearError={() => setDialogError(null)} onClose={closeDialog} onCreate={submitNewGroup} trigger={dialog.trigger} />}
    </div>
  );
}
