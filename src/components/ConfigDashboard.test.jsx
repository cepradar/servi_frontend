import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from './utils/axiosConfig';
import ConfigDashboard from './ConfigDashboard';

vi.mock('./utils/axiosConfig', () => ({ default: { get: vi.fn(), put: vi.fn() } }));
vi.mock('./utils/PermissionsContext', () => ({
  usePermissions: () => ({ permissions: ['config.roles.read', 'config.roles.write'], reload: vi.fn().mockResolvedValue() }),
}));
vi.mock('../api/services/dashboardService', () => ({
  default: { getConfig: vi.fn().mockResolvedValue({ data: {} }) },
}));

describe('ConfigDashboard ecommerce permissions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation((url) => {
      if (url === '/api/roles') return Promise.resolve({ data: [{ name: 'CLIENTE' }] });
      if (url === '/api/permissions') return Promise.resolve({ data: [] });
      if (url === '/api/permissions/role/CLIENTE') {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: [] });
    });
    api.put.mockResolvedValue({ data: null });
  });

  it('shows Ecommerce and can activate its permission when the backend catalog lacks it', async () => {
    render(<ConfigDashboard />);

    expect(await screen.findByText(/Ver Ecommerce/)).toBeInTheDocument();
    expect(screen.getAllByText('Ecommerce').length).toBeGreaterThan(0);
    const ecommerceCheckbox = screen.getByText('ecommerce.read').closest('label').querySelector('input');
    expect(ecommerceCheckbox).not.toBeChecked();
    fireEvent.click(ecommerceCheckbox);
    expect(ecommerceCheckbox).toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: 'Guardar permisos' }));
    await vi.waitFor(() => expect(api.put).toHaveBeenCalledWith(
      '/api/permissions/role/CLIENTE',
      expect.arrayContaining([
        expect.objectContaining({ permissionCode: 'ecommerce.read', active: true }),
      ])
    ));
  });
});
