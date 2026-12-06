import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SalesModule from './SalesModule';
import api from './utils/axiosConfig';

vi.mock('./utils/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('./utils/PermissionsContext', () => ({
  usePermissions: () => ({ permissions: ['sales.read', 'sales.invoice.pdf'] }),
}));
vi.mock('../context/SedesContext', () => ({ useSedes: () => ({ sedes: [], sedeActual: null }) }));
vi.mock('./DataTable', () => ({
  default: ({ data, columns }) => (
    <div>{data.map((row) => <div key={row.id}>{columns.find((column) => column.key === 'acciones').render(row)}</div>)}</div>
  ),
}));

describe('documento interno de venta', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation((url) => {
      if (url === '/api/ventas/listar') {
        return Promise.resolve({ data: [{ id: 'V-1', estado: 'PAGADA', activo: true, detalles: [] }] });
      }
      if (url === '/api/products/listar') return Promise.resolve({ data: [] });
      return Promise.resolve({ data: new Blob(['pdf']) });
    });
    window.URL.createObjectURL = vi.fn(() => 'blob:documento');
    window.URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  it('solicita y descarga el PDF de una venta directa pagada', async () => {
    render(<SalesModule />);
    fireEvent.click(await screen.findByRole('button', { name: 'Acciones' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Imprimir documento' }));

    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/api/facturas/documento-base/V-1', { responseType: 'blob' }));
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
    expect(window.URL.revokeObjectURL).toHaveBeenCalledWith('blob:documento');
  });
});