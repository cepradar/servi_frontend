import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axiosClient from '../../api/axiosClient';
import NequiPayment from './NequiPayment';

vi.mock('../../api/axiosClient', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const UUID = '890d2fb2-4979-41e2-a97a-47e3af28d605';

describe('NequiPayment', () => {
  beforeEach(() => {
    axiosClient.get.mockReset();
    axiosClient.post.mockReset();
    vi.stubGlobal('crypto', { randomUUID: vi.fn(() => UUID) });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('disables payment until the phone is a valid 10-digit mobile number', () => {
    render(<NequiPayment saleReference="V-1" />);
    const button = screen.getByRole('button', { name: 'Pagar con Nequi' });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Celular/), { target: { value: '3001234567' } });
    expect(button).toBeEnabled();
  });

  it('sends phone and idempotency key and shows the pending message', async () => {
    axiosClient.post.mockResolvedValue({ data: { status: 'PENDING', canRetry: false } });
    render(<NequiPayment saleReference="V-1" />);
    fireEvent.change(screen.getByLabelText(/Celular/), { target: { value: '3001234567' } });
    fireEvent.click(screen.getByRole('button', { name: 'Pagar con Nequi' }));

    expect(await screen.findByRole('status')).toHaveTextContent('notificación a tu app Nequi');
    expect(axiosClient.post).toHaveBeenCalledWith('/api/pagos/nequi/ventas/V-1', {
      phoneNumber: '3001234567',
      idempotencyKey: UUID,
    });
  });

  it('offers a retry only when the server allows it', async () => {
    axiosClient.post.mockResolvedValue({ data: { status: 'REJECTED', canRetry: true } });
    render(<NequiPayment saleReference="V-1" />);
    fireEvent.change(screen.getByLabelText(/Celular/), { target: { value: '3001234567' } });
    fireEvent.click(screen.getByRole('button', { name: 'Pagar con Nequi' }));

    expect(await screen.findByText('El pago fue rechazado en Nequi.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Intentar de nuevo' })).toBeInTheDocument();
  });

  it('explains when Nequi is unavailable', async () => {
    axiosClient.post.mockRejectedValue({ response: { status: 503 } });
    render(<NequiPayment saleReference="V-1" />);
    fireEvent.change(screen.getByLabelText(/Celular/), { target: { value: '3001234567' } });
    fireEvent.click(screen.getByRole('button', { name: 'Pagar con Nequi' }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('no está disponible'));
  });
});
