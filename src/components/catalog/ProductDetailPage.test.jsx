import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import axiosClient from '../../api/axiosClient';
import { CartProvider } from '../../context/CartContext';
import ProductDetailPage from './ProductDetailPage';

vi.mock('../../api/axiosClient', () => ({ default: { get: vi.fn() } }));

describe('ProductDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('carga el producto indicado por la ruta pública', async () => {
    axiosClient.get.mockResolvedValue({
      data: {
        id: 'P-42',
        name: 'Motor de lavadora',
        price: 180000,
        description: 'Compatible con varios modelos.',
        categoryName: 'Repuestos',
      },
    });

    render(
      <CartProvider>
        <MemoryRouter initialEntries={['/productos/P-42']}>
          <Routes>
            <Route path="/productos/:id" element={<ProductDetailPage />} />
          </Routes>
        </MemoryRouter>
      </CartProvider>
    );

    expect(await screen.findByRole('heading', { name: 'Motor de lavadora' })).toBeInTheDocument();
    expect(screen.getByText('Compatible con varios modelos.')).toBeInTheDocument();
    expect(axiosClient.get).toHaveBeenCalledWith(
      '/api/public/productos/P-42',
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
  });

  it('muestra estado no encontrado para un producto no publicado', async () => {
    axiosClient.get.mockRejectedValue({ response: { status: 404 } });

    render(
      <CartProvider>
        <MemoryRouter initialEntries={['/productos/oculto']}>
          <Routes>
            <Route path="/productos/:id" element={<ProductDetailPage />} />
          </Routes>
        </MemoryRouter>
      </CartProvider>
    );

    expect(await screen.findByRole('heading', { name: 'Producto no encontrado' })).toBeInTheDocument();
  });
});
