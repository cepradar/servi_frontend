import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OrdenServicio from './OrdenServicio';

const state = vi.hoisted(() => ({ permissions: [] }));

vi.mock('./utils/axiosConfig', () => ({
  default: { get: vi.fn().mockResolvedValue({ data: [] }) },
}));
vi.mock('./utils/PermissionsContext', () => ({
  usePermissions: () => ({ hasPermission: (permission) => state.permissions.includes(permission) }),
}));
vi.mock('../context/SedesContext', () => ({
  useSedes: () => ({ sedes: [], sedeActual: null }),
}));

describe('Acciones de órdenes por permiso', () => {
  beforeEach(() => {
    localStorage.clear();
    state.permissions = [];
  });

  it('no muestra asignación administrativa al técnico aunque tenga ese permiso', () => {
    localStorage.setItem('userRole', 'TECNICO');
    state.permissions = ['orders.read', 'orders.assign_tech', 'orders.update'];
    render(<OrdenServicio />);

    expect(screen.queryByRole('button', { name: 'Asignar Técnico' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Responder Orden' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entregar Orden' })).toBeInTheDocument();
  });

  it('muestra asignación al administrador autorizado y oculta acciones sin permiso', () => {
    localStorage.setItem('userRole', 'ADMIN');
    state.permissions = ['orders.read', 'orders.assign_tech'];
    render(<OrdenServicio />);

    expect(screen.getByRole('button', { name: 'Asignar Técnico' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Responder Orden' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Entregar Orden' })).not.toBeInTheDocument();
  });
});
