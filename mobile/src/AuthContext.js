import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from './api';
import { saveToken, getToken, clearToken } from './storage';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [organization, setOrganization] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async () => {
    const { data } = await api.get('/auth/me');
    setUser(data.user);
    setOrganization(data.organization);
  }, []);

  // On start: if a token is saved, restore the session
  useEffect(() => {
    (async () => {
      try {
        if (await getToken()) await loadMe();
      } catch (err) {
        // Only forget the token when the server says it is invalid
        if (err.response && err.response.status === 401) await clearToken();
      } finally {
        setLoading(false);
      }
    })();
  }, [loadMe]);

  const finish = async (data) => {
    await saveToken(data.token);
    await loadMe();
  };

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    await finish(data);
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    await finish(data);
  };

  const logout = async () => {
    await clearToken();
    setUser(null);
    setOrganization(null);
  };

  return (
    <AuthContext.Provider value={{ user, organization, loading, login, register, logout, refresh: loadMe }}>
      {children}
    </AuthContext.Provider>
  );
}