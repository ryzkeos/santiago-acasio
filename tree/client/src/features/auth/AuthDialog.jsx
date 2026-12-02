import { useId, useRef, useState } from 'react';
import Dialog from '../../components/Dialog.jsx';
import Field from '../../components/Field.jsx';

const tabs = [['login', 'Log In'], ['signup', 'Sign Up']];

export default function AuthDialog({ mode, onModeChange, onClose, onSubmit, error, busy, trigger }) {
  const id = useId();
  const tabRefs = useRef({});
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const isSignup = mode === 'signup';

  function changeMode(nextMode) {
    if (mode === nextMode) return;
    setPassword('');
    onModeChange(nextMode);
  }

  function moveTab(event) {
    const next = { ArrowLeft: isSignup ? 'login' : 'signup', ArrowRight: isSignup ? 'login' : 'signup', Home: 'login', End: 'signup' }[event.key];
    if (!next) return;
    event.preventDefault();
    changeMode(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <Dialog title={isSignup ? 'Sign Up' : 'Log In'} onClose={onClose} busy={busy} trigger={trigger} actions={(
      <>
        <button type="button" className="btn btn--secondary" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="btn btn--primary" form={`${id}-form`} disabled={busy}>{isSignup ? 'Create Account' : 'Log In'}</button>
      </>
    )}>
      <div className="auth-tabs" role="tablist" aria-label="Account access" onKeyDown={moveTab}>
        {tabs.map(([value, label]) => (
          <button type="button" key={value} ref={(element) => { tabRefs.current[value] = element; }} role="tab"
            id={`${id}-${value}`} aria-controls={`${id}-panel`} aria-selected={mode === value} tabIndex={mode === value ? 0 : -1}
            onClick={() => changeMode(value)} disabled={busy}>{label}</button>
        ))}
      </div>
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${mode}`}>
        <form id={`${id}-form`} className="form-stack" noValidate onSubmit={(event) => {
          event.preventDefault();
          onSubmit(mode, username, password);
        }}>
          <Field label="Username" name="username" value={username} onChange={(event) => setUsername(event.target.value)}
            autoComplete="username" aria-required="true" autoCapitalize="none" spellCheck={false} readOnly={busy}
            hint={isSignup ? '3–20 letters, numbers or underscores' : undefined} data-initial-focus />
          <Field label="Password" name="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)}
            autoComplete={isSignup ? 'new-password' : 'current-password'} aria-required="true" readOnly={busy}
            hint={isSignup ? 'At least 8 characters' : undefined} />
          {error && <p className="field__error" role="alert">{error}</p>}
        </form>
      </div>
    </Dialog>
  );
}
