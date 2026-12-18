import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from './api';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async (activeToken) => {
    const jwt = activeToken || token;
    if (!jwt) return null;
    const res = await api.getProfile(jwt);
    const profileUser = res.user || res;
    setUser(profileUser);
    return profileUser;
  }, [token]);

  useEffect(() => {
    if (token) {
      refreshProfile(token)
        .catch(() => {
          localStorage.removeItem('token');
          setToken(null);
          setUser(null);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token, refreshProfile]);

  const login = async (email, password) => {
    const response = await api.login({ email, password });
    setToken(response.token);
    setUser(response.user);
    localStorage.setItem('token', response.token);
    return response;
  };

  const register = async (userData) => {
    const response = await api.register(userData);
    setToken(response.token);
    setUser(response.user);
    localStorage.setItem('token', response.token);
    return response;
  };

  const logout = async () => {
    const activeToken = token;
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    if (activeToken) {
      await api.logout(activeToken).catch(() => {});
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, refreshProfile, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;