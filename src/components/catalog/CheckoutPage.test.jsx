import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axiosClient from '../../api/axiosClient';
import { CartProvider } from '../../context/CartContext';
import CheckoutPage from './CheckoutPage';

vi.mock('../../api/axiosClient', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const CART_KEY = 'serviprada-product-cart';
const CHECKOUT_KEY = 'serviprada-checkout-attempt';

describe('CheckoutPage', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem(CART_KEY, JSON.stringify([{ productId: 'P-1', quantity: 2 }]));
    vi.stubGlobal('crypto', { randomUUID: vi.fn(() => '890d2fb2-4979-41e2-a97a-47e3af28d605') });
    axiosClient.get.mockResolvedValue({
      data: { id: 'P-1', name: 'Filtro', price: 25000, imageUrl: null },
    });
    axiosClient.post.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function renderCheckout() {
    return render(
      <CartProvider>
        <MemoryRouter initialEntries={['/checkout']}>
          <Routes>
            <Route path="/checkout" element={<CheckoutPage />} />
          </Routes>
        </MemoryRouter>
      </CartProvider>
    );
  }

  it('sends product ids, quantities, current price, and idempotency key then clears the cart on confirmation', async () => {
    axiosClient.post.mockResolvedValue({
      data: {
        reference: 'ONLINE-V-000001',
        status: 'ABIERTA',
        date: '2026-01-01T10:00:00',
        total: 50000,
        items: [{ productId: 'P-1', productName: 'Filtro', quantity: 2, subtotal: 50000 }],
      },
    });
    renderCheckout();

    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar compra' }));

    expect(await screen.findByRole('heading', { name: 'Gracias por tu compra' })).toBeInTheDocument();
    expect(axiosClient.post).toHaveBeenCalledWith('/api/ventas/checkout', {
      idempotencyKey: '890d2fb2-4979-41e2-a97a-47e3af28d605',
      items: [{ productId: 'P-1', quantity: 2, expectedUnitPrice: '25000.00' }],
    });
    expect(screen.getByText('ONLINE-V-000001')).toBeInTheDocument();
    expect(screen.getByText('ABIERTA')).toBeInTheDocument();
    await waitFor(() => expect(JSON.parse(localStorage.getItem(CART_KEY))).toEqual([]));
    expect(sessionStorage.getItem(CHECKOUT_KEY)).toBeNull();
  });

  it('preserves the cart and reports server errors when checkout is rejected', async () => {
    axiosClient.post.mockRejectedValue({
      response: { status: 409, data: { message: 'Existencias insuficientes.' } },
    });
    renderCheckout();

    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar compra' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Existencias insuficientes.');
    expect(JSON.parse(localStorage.getItem(CART_KEY))).toEqual([{ productId: 'P-1', quantity: 2 }]);
  });
});
