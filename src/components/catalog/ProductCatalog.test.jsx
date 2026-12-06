import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import axiosClient from '../../api/axiosClient';
import { CartProvider } from '../../context/CartContext';
import ProductCatalog from './ProductCatalog';

vi.mock('../../api/axiosClient', () => ({ default: { get: vi.fn() } }));

describe('ProductCatalog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axiosClient.get.mockImplementation((url) => {
      if (url.endsWith('/categorias')) return Promise.resolve({ data: [{ id: 'cat-1', name: 'Repuestos' }] });
      return Promise.resolve({
        data: {
          content: [{ id: 'P-1', name: 'Filtro', price: 25000, imageUrl: null, categoryName: 'Repuestos' }],
          totalPages: 1,
        },
      });
    });
  });

  it('carga productos de la API, formatea el precio y usa la imagen local de respaldo', async () => {
    render(<CartProvider><MemoryRouter><ProductCatalog /></MemoryRouter></CartProvider>);

    expect(await screen.findByText('Filtro')).toBeInTheDocument();
    expect(screen.getByText(/25\.000/)).toBeInTheDocument();
    expect(screen.getByAltText('Fotografía de Filtro')).toHaveAttribute('src', '/product-placeholder.svg');
  });

  it('reemplaza una fotografía que no carga por el respaldo local', async () => {
    axiosClient.get.mockImplementation((url) => url.endsWith('/categorias')
      ? Promise.resolve({ data: [] })
      : Promise.resolve({
        data: {
          content: [{ id: 'P-2', name: 'Bomba', price: 50000, imageUrl: '/api/public/productos/P-2/imagen' }],
          totalPages: 1,
        },
      }));
    render(<CartProvider><MemoryRouter><ProductCatalog /></MemoryRouter></CartProvider>);

    const image = await screen.findByAltText('Fotografía de Bomba');
    fireEvent.error(image);
    await waitFor(() => expect(image).toHaveAttribute('src', '/product-placeholder.svg'));
  });
});
