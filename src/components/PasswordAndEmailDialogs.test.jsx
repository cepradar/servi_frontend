// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const post = vi.fn();
const get = vi.fn();
const toast = { success: vi.fn(), error: vi.fn(), info: vi.fn() };
const storage = new Map();

vi.mock('../api/axiosClient', () => ({ default: { post: (...a) => post(...a), get: (...a) => get(...a) } }));
vi.mock('./utils/axiosConfig', () => ({ default: { post: (...a) => post(...a), get: (...a) => get(...a) } }));
vi.mock('./ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('./utils/PermissionsContext', () => ({
  usePermissions: () => ({ permissions: ['invoices.email', 'invoices.read'] }),
}));

import ProfileMenu from './ProfileMenu';
import FacturasModule from './FacturasModule';

beforeEach(() => {
  vi.stubGlobal('localStorage', {
    clear: () => storage.clear(),
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key),
  });
  storage.clear();
  localStorage.setItem('authToken', 'session-token');
  post.mockReset();
  get.mockReset();
  window.prompt = vi.fn(() => { throw new Error('prompt() is not supported.'); });
  window.confirm = vi.fn(() => false);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('ProfileMenu change password', () => {
  const openModal = () => {
    render(<ProfileMenu userName="Ana" />);
    fireEvent.click(screen.getByAltText('Profile').closest('button'));
    fireEvent.click(screen.getByText('Cambiar Contraseña'));
  };
  const fill = (current, next, confirm) => {
    fireEvent.change(screen.getByLabelText('Contraseña actual'), { target: { value: current } });
    fireEvent.change(screen.getByLabelText('Nueva contraseña'), { target: { value: next } });
    fireEvent.change(screen.getByLabelText('Confirmar nueva contraseña'), { target: { value: confirm } });
  };

  it('does not use window.prompt and sends current and new password', async () => {
    get.mockRejectedValue(new Error('no picture'));
    post.mockResolvedValue({ data: { message: 'ok' } });
    openModal();
    fill('actual-123', 'nueva-12345', 'nueva-12345');
    fireEvent.click(screen.getByText('Guardar'));

    await waitFor(() => expect(post).toHaveBeenCalledWith('/auth/change-password',
      { currentPassword: 'actual-123', newPassword: 'nueva-12345' }));
    expect(window.prompt).not.toHaveBeenCalled();
  });

  it('rejects mismatched or short passwords without calling the API', () => {
    get.mockRejectedValue(new Error('no picture'));
    openModal();
    fill('actual-123', 'corta', 'corta');
    fireEvent.click(screen.getByText('Guardar'));
    expect(screen.getByRole('alert').textContent).toMatch(/8 caracteres/);
    fill('actual-123', 'nueva-12345', 'otra-12345');
    fireEvent.click(screen.getByText('Guardar'));
    expect(screen.getByRole('alert').textContent).toMatch(/no coinciden/);
    expect(post).not.toHaveBeenCalled();
  });

  it('shows the server error inside the dialog', async () => {
    get.mockRejectedValue(new Error('no picture'));
    post.mockRejectedValue({ response: { data: { message: 'La contraseña actual no es correcta' } } });
    openModal();
    fill('mala', 'nueva-12345', 'nueva-12345');
    fireEvent.click(screen.getByText('Guardar'));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/no es correcta/));
  });
});

describe('FacturasModule email dialog', () => {
  const factura = { id: 7, email: 'cliente@example.com', estado: 'APROBADA' };

  it('identifies PDFs as internal documents without verified DIAN validation', async () => {
    get.mockResolvedValue({ data: [] });
    render(<FacturasModule />);
    expect(screen.getByRole('status')).toHaveTextContent(/documentos PDF son internos/i);
    expect(screen.getByRole('option', { name: /Enviada sin validación comprobada/i })).toBeInTheDocument();
    await screen.findByText('Sin facturas');
  });

  it('sends the invoice to the typed address without window.prompt', async () => {
    get.mockResolvedValue({ data: [factura] });
    post.mockResolvedValue({ data: { message: 'Enviado' } });
    render(<FacturasModule />);
    fireEvent.click(await screen.findByText('Correo'));
    expect(screen.getByText('APROBADA (sin verificación)')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Correo de destino'), { target: { value: 'otro@example.com' } });
    fireEvent.click(screen.getByText('Enviar'));

    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/facturacion/7/enviar-correo',
      { email: 'otro@example.com' }));
    expect(window.prompt).not.toHaveBeenCalled();
  });

  it('offers email delivery after downloading the PDF and allows changing the destination', async () => {
    get.mockImplementation((url) => Promise.resolve({
      data: url.endsWith('/pendientes') ? [] : url.endsWith('/pdf') ? new Blob(['pdf']) : [factura],
    }));
    post.mockResolvedValue({ data: { message: 'Enviado' } });
    window.confirm.mockReturnValue(true);
    window.URL.createObjectURL = vi.fn(() => 'blob:factura');
    window.URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<FacturasModule />);

    fireEvent.click(await screen.findByText('PDF'));
    const emailInput = await screen.findByLabelText('Correo de destino');
    expect(emailInput).toHaveValue('cliente@example.com');
    fireEvent.change(emailInput, { target: { value: 'otro@example.com' } });
    fireEvent.click(screen.getByText('Enviar'));

    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/facturacion/7/enviar-correo',
      { email: 'otro@example.com' }));
    expect(window.prompt).not.toHaveBeenCalled();
  });

  it('rejects an invalid address client-side', async () => {
    get.mockResolvedValue({ data: [factura] });
    render(<FacturasModule />);
    fireEvent.click(await screen.findByText('Correo'));
    fireEvent.change(screen.getByLabelText('Correo de destino'), { target: { value: 'no-es-correo' } });
    fireEvent.click(screen.getByText('Enviar'));
    expect(screen.getByRole('alert').textContent).toMatch(/correo válido/);
    expect(post).not.toHaveBeenCalled();
  });
});
