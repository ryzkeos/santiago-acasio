import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken, clearToken } from './api.js';

const AuthContext = createContext(null);

export const homeFor = (role) => (role === 'admin' ? '/products' : '/orders/new');

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Only wait for /me when there is a token to check.
  const [loading, setLoading] = useState(!!getToken());

  useEffect(() => {
    if (!getToken()) return;
    api.get('/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => clearToken())
      .finally(() => setLoading(false));
  }, []);

  async function login(username, password) {
    const res = await api.post('/auth/login', { username, password });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  async function updateProfile(body) {
    const res = await api.patch('/auth/me', body);
    setUser(res.user);
  }

  async function updateAvatar(avatar) {
    const res = await api.patch('/auth/me/avatar', { avatar });
    setUser(res.user);
  }

  function logout() {
    clearToken();
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, loading, login, logout, updateProfile, updateAvatar }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
