import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getMe } from '../api';

const Ctx = createContext(null);

// Only the auth keys get removed on logout/expiry — never a blanket clear().
// localStorage.clear() would also wipe per-user dashboard tile order and
// topnav drag-and-drop order (hrms3_dash_admin_*, hrms3_emp_tiles_*,
// hrms_nav3_*, etc.), causing layouts to reset to default on every relogin.
function clearAuthOnly() {
  localStorage.removeItem('hrms_token');
  localStorage.removeItem('hrms_type');
}

export function AuthProvider({ children }) {
  const [user, setUser]         = useState(null);
  const [userType, setUserType] = useState(null);
  const [loading, setLoading]   = useState(true);

  const load = useCallback(async () => {
    const token    = localStorage.getItem('hrms_token');
    const uType    = localStorage.getItem('hrms_type');
    if (!token || !uType) { setLoading(false); return; }
    try {
      const res = await getMe();
      setUser(res.data.user);
      setUserType(res.data.userType);
    } catch { clearAuthOnly(); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const login = (token, userData, type) => {
    localStorage.setItem('hrms_token', token);
    localStorage.setItem('hrms_type', type);
    setUser(userData);
    setUserType(type);
  };

  const logout = () => {
    clearAuthOnly();
    setUser(null);
    setUserType(null);
  };

  const refreshUser = useCallback(async () => {
    try {
      const res = await getMe();
      setUser(res.data.user);
      setUserType(res.data.userType);
    } catch { /* ignore */ }
  }, []);

  return <Ctx.Provider value={{ user, userType, loading, login, logout, refreshUser }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
