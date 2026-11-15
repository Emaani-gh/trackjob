import { useCallback, useEffect, useState } from 'react';
import { authApi, setUnauthorizedHandler } from '../api';
import LoginPage from './LoginPage';
import App from '../App';

// Decides what to show: a loading screen, the login page, or the app.
export default function AuthGate() {
  const [user, setUser] = useState(undefined); // undefined = still checking, null = logged out
  const [config, setConfig] = useState({ signupEnabled: false });
  const [notice, setNotice] = useState('');

  useEffect(() => {
    authApi.me().then((r) => setUser(r.user)).catch(() => setUser(null));
    authApi.config().then(setConfig).catch(() => {});
    // Any API call that gets "401 not logged in" sends you back to the login page
    setUnauthorizedHandler(() => {
      setNotice('Your session has ended. Please log in again.');
      setUser(null);
    });
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setNotice('');
      setUser(null);
    }
  }, []);

  if (user === undefined) {
    return <div className="splash" aria-busy="true"><span className="spinner" /></div>;
  }
  if (!user) {
    return (
      <LoginPage
        signupEnabled={config.signupEnabled}
        notice={notice}
        onLogin={(u) => { setNotice(''); setUser(u); }}
      />
    );
  }
  // key: a different user gets a completely fresh app state
  return <App key={user.id} user={user} onLogout={handleLogout} />;
}
