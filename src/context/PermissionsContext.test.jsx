import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import authService from '../api/services/authService';
import { PermissionsProvider, usePermissions } from './PermissionsContext';

vi.mock('../api/services/authService', () => ({
  default: { getPermissions: vi.fn() },
}));

function Consumer() {
  const { permissions, loading, reload } = usePermissions();
  return (
    <>
      <span>{loading ? 'Cargando' : permissions.join(',') || 'Sin permisos'}</span>
      <button onClick={reload}>Actualizar</button>
    </>
  );
}

describe('PermissionsProvider', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetAllMocks();
  });

  it('descarta respuestas anteriores después de cambiar de usuario', async () => {
    let resolveOld;
    localStorage.setItem('authToken', 'old-token');
    authService.getPermissions
      .mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }))
      .mockResolvedValueOnce({ data: ['orders.read'] });
    render(<PermissionsProvider><Consumer /></PermissionsProvider>);

    localStorage.setItem('authToken', 'new-token');
    fireEvent.click(screen.getByText('Actualizar'));
    expect(await screen.findByText('orders.read')).toBeInTheDocument();

    await act(async () => resolveOld({ data: ['sales.delete'] }));
    expect(screen.getByText('orders.read')).toBeInTheDocument();
    expect(screen.queryByText('sales.delete')).not.toBeInTheDocument();
  });

  it('borra los permisos cuando se cierra la sesión', async () => {
    localStorage.setItem('authToken', 'token');
    authService.getPermissions.mockResolvedValue({ data: ['sales.read'] });
    render(<PermissionsProvider><Consumer /></PermissionsProvider>);
    expect(await screen.findByText('sales.read')).toBeInTheDocument();

    localStorage.removeItem('authToken');
    act(() => window.dispatchEvent(new Event('auth-session-changed')));
    await waitFor(() => expect(screen.getByText('Sin permisos')).toBeInTheDocument());
  });
});
