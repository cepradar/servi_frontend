import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import axiosClient from '../api/axiosClient';
import { CartProvider } from '../context/CartContext';
import EcommerceModule from './EcommerceModule';

vi.mock('../api/axiosClient', () => ({ default: { get: vi.fn() } }));

describe('EcommerceModule', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axiosClient.get.mockImplementation((url) => {
      if (url === '/api/ventas/mis-compras') {
        return Promise.resolve({
          data: [{
            reference: 'ONLINE-V-000001',
            status: 'ABIERTA',
            date: '2026-01-01T10:00:00',
            total: 25000,
            items: [{ productId: 'P-1', productName: 'Filtro', quantity: 1 }],
          }],
        });
      }
      if (url.endsWith('/categorias')) return Promise.resolve({ data: [] });
      return Promise.resolve({ data: { content: [], totalPages: 0 } });
    });
  });

  it('loads the authenticated users own purchase history inside the dashboard module', async () => {
    render(
      <CartProvider>
        <MemoryRouter>
          <EcommerceModule />
        </MemoryRouter>
      </CartProvider>
    );

    expect(await screen.findByText('ONLINE-V-000001')).toBeInTheDocument();
    expect(screen.getByText('ABIERTA')).toBeInTheDocument();
    expect(screen.getByText('Filtro × 1')).toBeInTheDocument();
    expect(axiosClient.get).toHaveBeenCalledWith(
      '/api/ventas/mis-compras',
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
    await waitFor(() => expect(axiosClient.get).toHaveBeenCalledWith(
      '/api/public/productos/categorias',
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    ));
  });

  it('loads purchase history for any role granted access to Ecommerce', async () => {
    render(
      <CartProvider>
        <MemoryRouter>
          <EcommerceModule />
        </MemoryRouter>
      </CartProvider>
    );

    await waitFor(() => expect(axiosClient.get).toHaveBeenCalledWith(
      '/api/public/productos/categorias',
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    ));
    expect(await screen.findByText('ONLINE-V-000001')).toBeInTheDocument();
    expect(axiosClient.get).toHaveBeenCalledWith(
      '/api/ventas/mis-compras',
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
  });
});
