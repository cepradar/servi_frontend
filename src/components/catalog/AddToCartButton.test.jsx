import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { CartProvider } from '../../context/CartContext';
import AddToCartButton from './AddToCartButton';

const CART_KEY = 'serviprada-product-cart';

describe('AddToCartButton', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.removeItem('authToken');
  });

  it('preserves the selected product and asks visitors to sign in or register', () => {
    render(
      <CartProvider>
        <MemoryRouter>
          <AddToCartButton productId="P-17" quantity={3} />
        </MemoryRouter>
      </CartProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Agregar al carrito' }));

    expect(JSON.parse(localStorage.getItem(CART_KEY))).toEqual([
      { productId: 'P-17', quantity: 3 },
    ]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Acabas de agregar el producto al carrito.')).toBeInTheDocument();
    expect(screen.getByText(/debes iniciar sesión/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Crear cuenta' })).toHaveAttribute('href', '/?register=1');
  });

  it('confirms the addition and offers the cart when the user is signed in', () => {
    localStorage.setItem('authToken', 'token');
    render(
      <CartProvider>
        <MemoryRouter>
          <AddToCartButton productId="P-17" />
        </MemoryRouter>
      </CartProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Agregar al carrito' }));

    expect(screen.getByText('Acabas de agregar el producto al carrito.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver carrito' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Crear cuenta' })).not.toBeInTheDocument();
  });
});
