import React, { useCallback, useEffect, useMemo, useState } from 'react';
import CartStateContext from './CartStateContext';

const STORAGE_KEY = 'serviprada-product-cart';

function readStoredCart() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return { items: [], error: '' };
    const items = JSON.parse(stored);
    if (!Array.isArray(items) || items.some((item) => (
      typeof item?.productId !== 'string'
      || !Number.isInteger(item.quantity)
      || item.quantity < 1
      || item.quantity > 99
    ))) {
      return { items: [], error: 'El carrito guardado no tenía un formato válido y se inició uno nuevo.' };
    }
    return { items, error: '' };
  } catch (error) {
    console.error('No se pudo leer el carrito local:', error);
    return { items: [], error: 'No se pudo recuperar el carrito guardado en este navegador.' };
  }
}

export function CartProvider({ children }) {
  const [storedCart] = useState(readStoredCart);
  const [items, setItems] = useState(storedCart.items);
  const [storageError, setStorageError] = useState(storedCart.error);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      setStorageError('');
    } catch (error) {
      console.error('No se pudo persistir el carrito local:', error);
      setStorageError('El navegador no pudo guardar el carrito; se conservará solo mientras esta página permanezca abierta.');
    }
  }, [items]);

  const addItem = useCallback((productId, quantity = 1) => {
    if (!productId || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new Error('El producto o la cantidad no son válidos.');
    }
    setItems((current) => {
      const found = current.find((item) => item.productId === productId);
      if (!found) return [...current, { productId, quantity }];
      return current.map((item) => item.productId === productId
        ? { ...item, quantity: Math.min(99, item.quantity + quantity) }
        : item);
    });
  }, []);

  const setQuantity = useCallback((productId, quantity) => {
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new Error('La cantidad debe estar entre 1 y 99.');
    }
    setItems((current) => current.map((item) => item.productId === productId
      ? { ...item, quantity }
      : item));
  }, []);

  const removeItem = useCallback((productId) => {
    setItems((current) => current.filter((item) => item.productId !== productId));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);
  const itemCount = items.reduce((total, item) => total + item.quantity, 0);

  const value = useMemo(() => ({
    items, itemCount, storageError, addItem, setQuantity, removeItem, clearCart,
  }), [items, itemCount, storageError, addItem, setQuantity, removeItem, clearCart]);

  return <CartStateContext.Provider value={value}>{children}</CartStateContext.Provider>;
}
