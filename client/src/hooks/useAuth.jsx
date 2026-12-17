import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, USE_MOCK } from '../services/api.js';

const AuthContext = createContext(null);

// Holds the signed-in user. Signed-out visitors still chat as guests (see services/api.js).
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(() => !USE_MOCK && !!localStorage.getItem('token'));

  // Restore the session from a stored token.
  useEffect(() => {
    if (!checking) return;
    api.me()
      .then((r) => setUser(r.user))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setChecking(false));
  }, [checking]);

  // api.js fires this when the server rejects the stored token.
  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);

  const finish = (r) => {
    localStorage.setItem('token', r.token);
    setUser(r.user);
    return r.user;
  };
  const login = useCallback((email, password) => api.login(email, password).then(finish), []);
  const register = useCallback((email, password, name) => api.register(email, password, name).then(finish), []);
  const logout = useCallback(() => {
    localStorage.removeItem('token');
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, checking, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export default function useAuth() {
  return useContext(AuthContext);
}
