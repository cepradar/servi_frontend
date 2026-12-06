import { useContext } from 'react';
import CartStateContext from './CartStateContext';

export function useCart() {
  const value = useContext(CartStateContext);
  if (!value) throw new Error('useCart debe usarse dentro de CartProvider.');
  return value;
}
