import React, { createContext, useContext, useState, useEffect } from 'react';
import { loginApi, getMeApi } from '../api/endpoints.js';
import {
  clearAuthSession,
  getStoredAuthSession,
  saveAuthSession,
  saveAuthUser
} from '../utils/authSession.js';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => getStoredAuthSession()?.user ?? null);
  const [token, setToken] = useState(() => getStoredAuthSession()?.token ?? null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isCurrent = true;

    const checkAuth = async () => {
      if (!token) {
        if (isCurrent) setLoading(false);
        return;
      }

      try {
        const res = await getMeApi();
        if (res.data.success && isCurrent) {
          setUser(res.data.user);
          saveAuthUser(res.data.user);
        }
      } catch {
        if (!isCurrent) return;
        clearAuthSession();
        setToken(null);
        setUser(null);
      } finally {
        if (isCurrent) setLoading(false);
      }
    };

    checkAuth();
    return () => {
      isCurrent = false;
    };
  }, [token]);

  const login = async (username, password) => {
    try {
      const res = await loginApi({ username, password });
      if (res.data.success) {
        const { token: jwtToken, user: userData } = res.data;
        setToken(jwtToken);
        setUser(userData);
        saveAuthSession(jwtToken, userData);
        return { success: true, user: userData };
      }

      return { success: false, message: res.data.message || 'Login failed. Please check credentials.' };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Login failed. Please check credentials.'
      };
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    clearAuthSession();
  };

  const hasRole = (...roles) => {
    if (!user) return false;
    return roles.includes(user.role);
  };

  const isSuperAdmin = Boolean(user?.is_super_admin || user?.role === 'Super Admin');

  /**
   * Checks if a module is enabled for the current tenant.
   * Super Admins have access to everything.
   * If enabledModules is not loaded yet or empty, defaults to true for safety.
   */
  const isFeatureEnabled = (moduleKey) => {
    if (isSuperAdmin) return true;
    if (!user?.enabledModules || user.enabledModules.length === 0) return true;
    return user.enabledModules.includes(moduleKey);
  };

  const tenant = user?.tenant || null;

  const updateUser = (userData) => {
    setUser(userData);
    saveAuthUser(userData);
  };

  const updateTenantBranding = (tenantUpdates) => {
    if (!user) return;
    const updatedUser = {
      ...user,
      tenant: {
        ...(user.tenant || {}),
        ...tenantUpdates
      }
    };
    setUser(updatedUser);
    saveAuthUser(updatedUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        updateUser,
        updateTenantBranding,
        token,
        loading,
        login,
        logout,
        hasRole,
        isSuperAdmin,
        isFeatureEnabled,
        tenant
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
