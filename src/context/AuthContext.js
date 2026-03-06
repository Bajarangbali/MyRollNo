import React, {createContext, useState, useEffect, useContext, useCallback} from 'react';
import authService from '../services/authService';
import {getPrimaryRole} from '../utils/roleUtils';

const AuthContext = createContext({});

export const AuthProvider = ({children}) => {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [roles, setRoles] = useState([]);
  const [primaryRole, setPrimaryRole] = useState(null);
  const [userId, setUserId] = useState(null);
  const [email, setEmail] = useState(null);
  const [orgId, setOrgId] = useState(null);
  const [branchId, setBranchId] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    restoreSession();
  }, []);

  const restoreSession = async () => {
    try {
      const stored = await authService.getStoredAuth();
      if (stored?.access_token && stored?.user_data) {
        applyAuth(stored.access_token, stored.user_data);
      }
    } catch {
      // no-op
    } finally {
      setLoading(false);
    }
  };

  const applyAuth = useCallback((accessToken, userData) => {
    const {payload, roles: r, userId: uid, email: em, orgId: oid, branchId: bid} = userData;
    setToken(accessToken);
    setUser(payload);
    setRoles(r || []);
    setPrimaryRole(getPrimaryRole(r || []));
    setUserId(uid);
    setEmail(em);
    setOrgId(oid);
    setBranchId(bid);
    setIsAuthenticated(true);
  }, []);

  /** Step 1: Get Keycloak auth URL to load in WebView */
  const getAuthUrl = useCallback(async () => {
    return await authService.buildAuthUrl();
  }, []);

  /** Step 2: Called with the code after WebView catches the redirect */
  const loginWithCode = useCallback(async code => {
    const result = await authService.exchangeCodeForTokens(code);
    await authService.storeAuth(result);
    const userData = {
      payload: result.payload,
      roles: result.roles,
      userId: result.userId,
      email: result.email,
      orgId: result.orgId,
      branchId: result.branchId,
    };
    applyAuth(result.accessToken, userData);
    return result;
  }, [applyAuth]);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setToken(null);
      setUser(null);
      setRoles([]);
      setPrimaryRole(null);
      setUserId(null);
      setEmail(null);
      setOrgId(null);
      setBranchId(null);
      setIsAuthenticated(false);
    }
  }, []);

  const updateOrgContext = useCallback(({orgId: oid, branchId: bid}) => {
    if (oid) setOrgId(oid);
    if (bid) setBranchId(bid);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        roles,
        primaryRole,
        userId,
        email,
        orgId,
        branchId,
        isAuthenticated,
        loading,
        getAuthUrl,
        loginWithCode,
        logout,
        updateOrgContext,
      }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export default AuthContext;
