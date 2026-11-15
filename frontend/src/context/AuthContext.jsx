import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  fetchCurrentUser,
  loginUser,
  logoutUser,
  getStoredToken,
  setStoredToken,
} from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(getStoredToken());
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  /**
   * Loads authenticated user from backend if token exists.
   */
  const loadUser = useCallback(async () => {
    const currentToken = getStoredToken();
    if (!currentToken) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const res = await fetchCurrentUser();
      if (res?.data?.user) {
        setUser(res.data.user);
      } else {
        setUser(null);
        setStoredToken(null);
        setToken(null);
      }
    } catch (err) {
      console.warn('Session verification failed:', err.message);
      setUser(null);
      setStoredToken(null);
      setToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  /**
   * Authenticates user, verifies backend authorization, and stores session.
   */
  const login = async (email, password) => {
    setAuthError(null);
    try {
      const res = await loginUser(email, password);
      const authenticatedUser = res?.data?.user;
      const sessionToken = res?.data?.token;

      if (!sessionToken || !authenticatedUser) {
        throw new Error('Invalid login response from server.');
      }

      setToken(sessionToken);
      setUser(authenticatedUser);
      return authenticatedUser;
    } catch (err) {
      setAuthError(err.message);
      throw err;
    }
  };

  /**
   * Terminates active session.
   */
  const logout = async () => {
    try {
      await logoutUser();
    } catch (e) {
      // Ignored
    } finally {
      setUser(null);
      setToken(null);
      setStoredToken(null);
    }
  };

  const value = {
    user,
    token,
    loading,
    authError,
    isAuthenticated: Boolean(user && token),
    role: user?.role || null,
    login,
    logout,
    refreshUser: loadUser,
    setUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
