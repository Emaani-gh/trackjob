import { useState } from 'react';
import { authApi } from '../api';

// Login page (and "Create account" when sign-up is enabled on the server)
export default function LoginPage({ signupEnabled, notice, onLogin }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isRegister = mode === 'register';

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (isRegister && password !== repeat) {
      setError('The passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const { user } = isRegister
        ? await authApi.register(username, password)
        : await authApi.login(username, password, remember);
      onLogin(user);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  function switchMode(next) {
    setMode(next);
    setError('');
    setPassword('');
    setRepeat('');
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <div className="auth-logo" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="7" width="18" height="13" rx="2" />
            <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18" />
          </svg>
        </div>
        <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
        <p className="auth-sub">
          {isRegister ? 'Start tracking your job applications.' : 'Log in to your job application tracker.'}
        </p>

        {notice && !error && <p className="auth-notice">{notice}</p>}

        <label>
          Username
          <input
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck="false"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            autoFocus
          />
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={isRegister ? 8 : undefined}
          />
        </label>
        {isRegister && (
          <label>
            Repeat password
            <input
              type="password"
              name="repeat"
              autoComplete="new-password"
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
              required
            />
            <span className="hint">At least 8 characters.</span>
          </label>
        )}
        {!isRegister && (
          <label className="checkbox">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Remember me for 30 days
          </label>
        )}

        {error && <p className="auth-error" role="alert">{error}</p>}

        <button type="submit" className="auth-submit" disabled={busy}>
          {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
        </button>

        {signupEnabled && (
          <p className="auth-switch">
            {isRegister ? (
              <>Already have an account? <button type="button" className="link" onClick={() => switchMode('login')}>Log in</button></>
            ) : (
              <>New here? <button type="button" className="link" onClick={() => switchMode('register')}>Create an account</button></>
            )}
          </p>
        )}
      </form>
    </div>
  );
}
