import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const success = vi.fn();
const error = vi.fn();
const getConfig = vi.fn();
const setConfig = vi.fn();

vi.mock('./utils/axiosConfig', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: [{ name: 'ADMIN', description: 'Administrador', active: true, color: '#111111' }] }),
    post: vi.fn(), put: vi.fn(), delete: vi.fn(),
  },
}));
vi.mock('./utils/PermissionsContext', () => ({
  usePermissions: () => ({ permissions: ['config.billing.read'], hasPermission: () => true }),
}));
vi.mock('./ui/Toast', () => ({ useToast: () => ({ toast: { success, error, info: vi.fn(), warn: vi.fn() } }) }));
vi.mock('../api/services/dashboardService', () => ({
  default: { getConfig: (...a) => getConfig(...a), setConfig: (...a) => setConfig(...a) },
}));
vi.mock('./FacturacionConfigPanel', () => ({ default: () => null }));

import MiscManager from './MiscManager';

describe('MiscManager - Roles de usuario', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getConfig.mockResolvedValue({ data: { startScreen: 'WELCOME', configJson: '' } });
    setConfig.mockResolvedValue({ data: {} });
  });

  it('muestra la pantalla de inicio como columna y permite cambiarla', async () => {
    render(<MiscManager />);
    fireEvent.click(await screen.findByText('Roles de usuario'));
    expect(await screen.findByText('Pantalla de inicio')).toBeTruthy();

    const select = await screen.findByLabelText('Pantalla de inicio de ADMIN');
    await waitFor(() => expect(select.value).toBe('WELCOME'));

    fireEvent.change(select, { target: { value: 'DASHBOARD' } });
    await waitFor(() => expect(setConfig).toHaveBeenCalledWith('ADMIN', { startScreen: 'DASHBOARD', configJson: '' }));
    await waitFor(() => expect(success).toHaveBeenCalled());
  });
});
