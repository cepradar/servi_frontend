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

  it('shows and saves Sedes and Correo masivo permissions by role', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/api/roles') return Promise.resolve({ data: [{ name: 'ADMIN' }] });
      if (url === '/api/permissions') return Promise.resolve({ data: [] });
      if (url === '/api/permissions/role/ADMIN') {
        return Promise.resolve({ data: [
          { code: 'config.sedes.read', label: 'Ver sedes', moduleKey: 'config', categoryKey: 'sedes', assigned: false },
          { code: 'config.sedes.create', label: 'Crear sedes', moduleKey: 'config', categoryKey: 'sedes', assigned: false },
          { code: 'config.sedes.update', label: 'Editar sedes', moduleKey: 'config', categoryKey: 'sedes', assigned: false },
          { code: 'config.sedes.delete', label: 'Eliminar sedes', moduleKey: 'config', categoryKey: 'sedes', assigned: false },
          { code: 'config.sedes.toggle', label: 'Activar/desactivar sedes', moduleKey: 'config', categoryKey: 'sedes', assigned: false },
          { code: 'config.email.read', label: 'Ver correo masivo', moduleKey: 'config', categoryKey: 'email', assigned: false },
          { code: 'config.email.write', label: 'Gestionar correo masivo', moduleKey: 'config', categoryKey: 'email', assigned: false },
        ] });
      }
      return Promise.resolve({ data: [] });
    });

    render(<ConfigDashboard />);

    expect(await screen.findByText('config.sedes.read')).toBeInTheDocument();
    expect(screen.getByText('config.email.read')).toBeInTheDocument();
    expect(screen.getByText('Sedes')).toBeInTheDocument();
    expect(screen.getByText('Correo masivo')).toBeInTheDocument();

    fireEvent.click(screen.getByText('config.sedes.create').closest('label').querySelector('input'));
    fireEvent.click(screen.getByText('config.email.write').closest('label').querySelector('input'));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar permisos' }));

    await vi.waitFor(() => expect(api.put).toHaveBeenCalledWith(
      '/api/permissions/role/ADMIN',
      expect.arrayContaining([
        expect.objectContaining({ permissionCode: 'config.sedes.create', active: true }),
        expect.objectContaining({ permissionCode: 'config.email.write', active: true }),
      ])
    ));
  });
});
