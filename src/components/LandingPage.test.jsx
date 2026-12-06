import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import axiosClient from '../api/axiosClient';
import { CartProvider } from '../context/CartContext';
import LandingPage from './LandingPage';

vi.mock('../api/axiosClient', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('../hooks/useCompanyInfo', () => ({
  useCompanyInfo: () => ({ companyInfo: { razonSocial: 'Serviprada', telefono: '300 123 4567' }, loading: false }),
}));

describe('LandingPage product carousel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axiosClient.get.mockImplementation((url) => {
      if (url === '/api/public/productos') {
        return Promise.resolve({
          data: {
            content: [{
              id: 'P-1',
              name: 'Filtro de agua',
              price: 25000,
              imageUrl: null,
              categoryName: 'Repuestos',
              applianceTypeName: 'Nevera',
            }],
            totalPages: 1,
          },
        });
      }
      if (url === '/api/public/productos/categorias') {
        return Promise.resolve({ data: [{ id: 'CAT-1', name: 'Repuestos' }] });
      }
      if (url === '/api/public/productos/tipos-electrodomestico') {
        return Promise.resolve({ data: [{ id: 3, name: 'Nevera' }] });
      }
      if (url === '/api/public/servicios') {
        return Promise.resolve({ data: [{
          id: 7,
          name: 'Mantenimiento de nevera',
          description: 'Revisión completa',
          basePrice: 80000,
          applianceTypeName: 'Nevera',
          category: 'Mantenimiento',
        }] });
      }
      return Promise.resolve({ data: { content: [], totalPages: 0 } });
    });
  });

  const renderLanding = () => render(
    <CartProvider>
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    </CartProvider>
  );

  it('shows the catalog inside the top sliding cards and not as a separate section', async () => {
    renderLanding();

    expect(await screen.findByText('Filtro de agua')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'Productos' })).toHaveLength(1);
    expect(screen.queryByText('Nuestros productos')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver detalles' })).toHaveAttribute('href', '/productos/P-1');
  });

  it('has no catalog or cart buttons in the header', async () => {
    renderLanding();
    await screen.findByText('Filtro de agua');

    expect(screen.queryByRole('link', { name: /^Carrito/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Catálogo' })).not.toBeInTheDocument();
  });

  it('turns a service card into a prefilled WhatsApp request', async () => {
    renderLanding();

    const card = await screen.findByRole('link', { name: 'Solicitar Mantenimiento de nevera por WhatsApp' });
    expect(card).toHaveAttribute('target', '_blank');
    const href = card.getAttribute('href');
    expect(href.startsWith('https://wa.me/573001234567?text=')).toBe(true);
    expect(decodeURIComponent(href)).toContain('Mantenimiento de nevera');
  });

  it('filters by category and appliance type and sorts by price', async () => {
    renderLanding();
    await screen.findByText('Filtro de agua');
    await waitFor(() => expect(
      within(screen.getByLabelText('Filtrar por tipo de electrodoméstico')).getByRole('option', { name: 'Nevera' })
    ).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText('Filtrar por categoría'), { target: { value: 'CAT-1' } });
    fireEvent.change(screen.getByLabelText('Filtrar por tipo de electrodoméstico'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('Ordenar productos'), { target: { value: 'price-desc' } });

    await waitFor(() => expect(axiosClient.get).toHaveBeenCalledWith(
      '/api/public/productos',
      expect.objectContaining({
        params: expect.objectContaining({
          categoryId: 'CAT-1',
          applianceTypeId: '3',
          sortBy: 'price',
          direction: 'desc',
        }),
      })
    ));
  });
});
