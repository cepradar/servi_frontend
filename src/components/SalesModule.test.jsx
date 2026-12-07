import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SalesModule from './SalesModule';
import api from './utils/axiosConfig';

vi.mock('./utils/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('./utils/PermissionsContext', () => ({
  usePermissions: () => ({ permissions: permissionState.permissions }),
}));
const permissionState = vi.hoisted(() => ({ permissions: ['sales.read', 'sales.invoice.pdf'] }));
vi.mock('../context/SedesContext', () => ({ useSedes: () => ({ sedes: [], sedeActual: null }) }));
vi.mock('./DataTable', () => ({
  default: ({ data, columns }) => (
    <div>{data.map((row) => <div key={row.id}>{columns.find((column) => column.key === 'acciones').render(row)}</div>)}</div>
  ),
}));

describe('documento interno de venta', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    permissionState.permissions = ['sales.read', 'sales.invoice.pdf'];
    api.get.mockImplementation((url) => {
      if (url === '/api/ventas/listar') {
        return Promise.resolve({ data: [{ id: 'V-1', estado: 'PAGADA', activo: true, usuarioUsername: 'tecnico-2', emailComprador: 'cliente@example.com', detalles: [] }] });
      }
      if (url === '/api/products/listar') return Promise.resolve({ data: [] });
      return Promise.resolve({ data: new Blob(['pdf']) });
    });
    window.URL.createObjectURL = vi.fn(() => 'blob:documento');
    window.URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  it('permite imprimir una venta de otro usuario con el permiso PDF de ventas', async () => {
    permissionState.permissions = ['sales.read', 'sales.invoice.pdf'];
    render(<SalesModule />);
    fireEvent.click(await screen.findByRole('button', { name: 'Acciones' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Imprimir documento' }));

    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/api/facturas/documento-base/V-1', { responseType: 'blob' }));
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
  });

  it('no permite imprimir con solo el permiso para ver ventas', async () => {
    permissionState.permissions = ['sales.read'];
    render(<SalesModule />);
    fireEvent.click(await screen.findByRole('button', { name: 'Acciones' }));

    expect(screen.queryByRole('menuitem', { name: 'Imprimir documento' })).not.toBeInTheDocument();
  });

  it('solicita y descarga el PDF de una venta directa pagada', async () => {
    api.post.mockResolvedValue({ data: { message: 'Enviado' } });
    render(<SalesModule />);
    fireEvent.click(await screen.findByRole('button', { name: 'Acciones' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Imprimir documento' }));

    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/api/facturas/documento-base/V-1', { responseType: 'blob' }));
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
    expect(window.URL.revokeObjectURL).toHaveBeenCalledWith('blob:documento');
    fireEvent.change(await screen.findByLabelText('Correo de destino'), { target: { value: 'otro@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/api/facturas/documento-base/V-1/enviar-correo',
      { email: 'otro@example.com' }));
  });

  it('avisa cuando el cliente no tiene correo y permite escribir un destinatario para el envío', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/api/ventas/listar') {
        return Promise.resolve({ data: [{ id: 'V-1', estado: 'PAGADA', activo: true, emailComprador: '', detalles: [] }] });
      }
      if (url === '/api/products/listar') return Promise.resolve({ data: [] });
      return Promise.resolve({ data: new Blob(['pdf']) });
    });
    api.post.mockResolvedValue({ data: { message: 'Enviado' } });
    render(<SalesModule />);
    fireEvent.click(await screen.findByRole('button', { name: 'Acciones' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Imprimir documento' }));
    const emailInput = await screen.findByLabelText('Correo de destino');
    expect(screen.getByRole('status')).toHaveTextContent(/no tiene correo registrado/i);
    expect(emailInput).toHaveValue('');
    fireEvent.change(emailInput, { target: { value: 'alterno@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/api/facturas/documento-base/V-1/enviar-correo',
      { email: 'alterno@example.com' }));
  });
});