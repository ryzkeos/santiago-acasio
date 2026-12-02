import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/client.js';

// Who is signed in: undefined while checking, null for a guest, else { id, username, role }.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [me, setMe] = useState(undefined);

  useEffect(() => {
    authApi.me().then(setMe, () => setMe(null));
  }, []);

  const login = useCallback(async (username, password, role) => setMe(await authApi.login(username, password, role)), []);
  const register = useCallback(async (username, password) => setMe(await authApi.register(username, password)), []);
  const logout = useCallback(async () => {
    await authApi.logout().catch(() => {});
    setMe(null);
  }, []);

  const value = useMemo(() => ({ me, login, register, logout }), [me, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
