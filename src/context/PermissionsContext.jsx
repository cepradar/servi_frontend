import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import authService from '../api/services/authService';

const PermissionsContext = createContext({
  permissions: [],
  hasPermission: () => false,
  loading: false,
  reload: () => {},
});

/**
 * Proveedor global de permisos.
 * Carga los códigos activos del usuario desde GET /api/permissions/me
 * y los expone a través del contexto para usar con usePermissions() o <Can />.
 */
export function PermissionsProvider({ children }) {
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('authToken')));
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const currentRequest = ++requestId.current;
    const token = localStorage.getItem('authToken');
    setPermissions([]);
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await authService.getPermissions();
      if (requestId.current === currentRequest && localStorage.getItem('authToken') === token) {
        setPermissions(Array.isArray(res.data) ? res.data : []);
      }
    } catch (error) {
      if (requestId.current === currentRequest) {
        console.error('No se pudieron cargar los permisos:', error);
        setPermissions([]);
      }
    } finally {
      if (requestId.current === currentRequest) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') load();
    };
    const handleStorage = (event) => {
      if (event.key === 'authToken' || event.key === null) load();
    };
    window.addEventListener('auth-session-changed', load);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      requestId.current += 1;
      window.removeEventListener('auth-session-changed', load);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [load]);

  const hasPermission = useCallback(
    (code) => permissions.includes(code),
    [permissions]
  );

  return (
    <PermissionsContext.Provider value={{ permissions, hasPermission, loading, reload: load }}>
      {children}
    </PermissionsContext.Provider>
  );
}

export function usePermissions() {
  return useContext(PermissionsContext);
}
