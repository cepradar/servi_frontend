import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
        ? [{ id: 'OS-1', activo: true, entregado: false, clienteEmail: 'cliente@example.com', estado: 'ORDEN_SERVICIO_CREADA', fechaIngreso: '2026-01-01' }]
        : [],
    }));
    api.post.mockResolvedValue({ data: { message: 'Enviado' } });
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

  it('no permite imprimir órdenes con solo el permiso de lectura', async () => {
    state.permissions = ['orders.read'];
    render(<OrdenServicio />);

    fireEvent.click(await screen.findByRole('button', { name: 'Acciones' }));

    expect(screen.queryByRole('menuitem', { name: 'Imprimir orden' })).not.toBeInTheDocument();
  });

  it('envía el PDF de la orden a la dirección editable', async () => {
    state.permissions = ['orders.read', 'orders.pdf'];
    window.URL.createObjectURL = vi.fn(() => 'blob:orden');
    window.URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<OrdenServicio />);

    fireEvent.click(await screen.findByRole('button', { name: 'Acciones' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Imprimir orden' }));
    fireEvent.change(await screen.findByLabelText('Correo de destino'), { target: { value: 'otro@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/api/servicios-reparacion/OS-1/enviar-correo',
      { email: 'otro@example.com' }));
  });
});
