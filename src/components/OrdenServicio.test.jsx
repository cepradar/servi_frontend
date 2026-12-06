import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OrdenServicio from './OrdenServicio';
import api from './utils/axiosConfig';

const state = vi.hoisted(() => ({ permissions: [] }));
const storage = new Map();

vi.mock('./utils/axiosConfig', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));
vi.mock('./DataTable', () => ({
  default: ({ data, columns }) => (
    <div>{data.map((row) => <div key={row.id}>{columns.find((column) => column.key === 'acciones').render(row)}</div>)}</div>
  ),
}));
vi.mock('./utils/PermissionsContext', () => ({
  usePermissions: () => ({ hasPermission: (permission) => state.permissions.includes(permission) }),
}));
vi.mock('../context/SedesContext', () => ({
  useSedes: () => ({ sedes: [], sedeActual: null }),
}));

describe('Acciones de órdenes por permiso', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      clear: () => storage.clear(),
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value)),
    });
    localStorage.clear();
    state.permissions = [];
    api.get.mockImplementation((url) => Promise.resolve({
      data: url === '/api/servicios-reparacion/listar'
        ? [{ id: 'OS-1', activo: true, entregado: false, estado: 'ORDEN_SERVICIO_CREADA', fechaIngreso: '2026-01-01' }]
        : [],
    }));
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

  it('permite imprimir una orden desde su creación con el permiso PDF', async () => {
    state.permissions = ['orders.read', 'orders.pdf'];
    render(<OrdenServicio />);

    fireEvent.click(await screen.findByRole('button', { name: 'Acciones' }));

    expect(screen.getByRole('menuitem', { name: 'Imprimir orden' })).toBeInTheDocument();
  });
});
