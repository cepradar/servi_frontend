import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import axiosClient from '../../api/axiosClient';
import Login from './Login';

vi.mock('../../api/axiosClient', () => ({ default: { post: vi.fn() } }));
vi.mock('../../context/PermissionsContext', () => ({
  usePermissions: () => ({ reload: vi.fn().mockResolvedValue([]) }),
}));
vi.mock('../../context/SedesContext', () => ({
  useSedes: () => ({ reload: vi.fn().mockResolvedValue([]) }),
}));
vi.mock('../../hooks/useCompanyInfo', () => ({
  useCompanyInfo: () => ({ companyInfo: null, logoUrl: null }),
}));

function DashboardLocation() {
  const location = useLocation();
  return <output data-testid="dashboard-location">{location.pathname}{location.search}</output>;
}

describe('Login', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('returns an authenticated customer to the Ecommerce module in the main dashboard', async () => {
    axiosClient.post.mockResolvedValue({
      data: {
        token: 'customer-token',
        role: 'CLIENTE',
        username: 'buyer@example.test',
        fullName: 'Ana Cliente',
      },
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={<DashboardLocation />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText('Usuario'), { target: { value: 'buyer@example.test' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'secret-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar Sesión' }));

    expect(await screen.findByTestId('dashboard-location'))
      .toHaveTextContent('/dashboard?module=ecommerce');
    expect(localStorage.getItem('userRole')).toBe('CLIENTE');
  });

  it('returns another role to Ecommerce when login was requested from the cart prompt', async () => {
    axiosClient.post.mockResolvedValue({
      data: {
        token: 'admin-token',
        role: 'ADMIN',
        username: 'admin',
        fullName: 'Administrador',
      },
    });

    render(
      <MemoryRouter initialEntries={[{
        pathname: '/login',
        state: { from: { pathname: '/dashboard', search: '?module=ecommerce' } },
      }]}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={<DashboardLocation />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText('Usuario'), { target: { value: 'admin' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'secret-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar Sesión' }));

    expect(await screen.findByTestId('dashboard-location'))
      .toHaveTextContent('/dashboard?module=ecommerce');
  });
});
