import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, Link } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CartProvider } from '../../context/CartContext';
import CartPage from './CartPage';
import Dashboard from '../Dashboard';

vi.mock('../../context/PermissionsContext', () => ({
  usePermissions: () => ({ permissions: ['ecommerce.read'], loading: false }),
}));
vi.mock('../../hooks/useCompanyInfo', () => ({ useCompanyInfo: () => ({}) }));
vi.mock('../../hooks/useMobile', () => ({ useMobile: () => ({ isMobile: false, isTablet: false }) }));
vi.mock('../../api/services/authService', () => ({
  default: { getCurrentUser: vi.fn().mockResolvedValue({ data: {} }) },
}));
vi.mock('../SideBar', () => ({
  default: ({ onModuleChange }) => <nav aria-label="Módulos"><button onClick={() => onModuleChange('home')}>Inicio</button></nav>,
}));
vi.mock('../NavBar', () => ({ default: () => <header>Barra superior</header> }));
vi.mock('../EcommerceModule', () => ({
  default: () => <section><h1>Ecommerce</h1><Link to="/carrito">Abrir carrito</Link></section>,
}));

describe('navegación del carrito', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('mantiene el regreso al catálogo público para visitantes', () => {
    render(<CartProvider><MemoryRouter><CartPage /></MemoryRouter></CartProvider>);
    expect(screen.getByRole('link', { name: /Continuar comprando/ })).toHaveAttribute('href', '/#productos');
    expect(screen.getByRole('link', { name: 'Explorar productos' })).toHaveAttribute('href', '/#productos');
  });

  it('muestra el carrito autenticado dentro del dashboard y vuelve a Ecommerce', async () => {
    localStorage.setItem('authToken', 'token-de-prueba');
    localStorage.setItem('userRole', 'CLIENTE');
    render(
      <CartProvider>
        <MemoryRouter initialEntries={['/dashboard?module=ecommerce']}>
          <Routes>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/carrito" element={<Dashboard cartView />} />
          </Routes>
        </MemoryRouter>
      </CartProvider>
    );

    fireEvent.click(await screen.findByRole('link', { name: 'Abrir carrito' }));
    expect(await screen.findByRole('heading', { name: 'Tu carrito' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Módulos' })).toBeInTheDocument();
    expect(screen.getByText('Barra superior')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explorar productos' })).toHaveAttribute('href', '/dashboard?module=ecommerce');
    fireEvent.click(screen.getByRole('link', { name: /Continuar comprando/ }));
    expect(await screen.findByRole('heading', { name: 'Ecommerce' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Módulos' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Abrir carrito' }));
    expect(await screen.findByRole('heading', { name: 'Tu carrito' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Inicio' }));
    expect(await screen.findByRole('heading', { name: 'Bienvenido a tu espacio de cliente' })).toBeInTheDocument();
  });
});