import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { usePermissions } from '../../context/PermissionsContext';

/**
 * Ruta protegida que redirige al login si no hay token JWT.
 * No realiza validación del token en el servidor — esa validación
 * la hace el interceptor de axios al recibir un 401.
 */
export default function ProtectedRoute({ children, allowedRoles, requiredPermission }) {
  const isAuthenticated = Boolean(localStorage.getItem('authToken'));
  const location = useLocation();
  const { permissions, loading } = usePermissions();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (allowedRoles && !allowedRoles.includes(localStorage.getItem('userRole'))) {
    return <Navigate to="/dashboard" replace />;
  }
  if (requiredPermission && loading) {
    return <div role="status" className="p-8 text-center text-slate-600">Verificando permisos...</div>;
  }
  if (requiredPermission && !permissions.includes(requiredPermission)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
