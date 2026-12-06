import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/useCart';

const ECOMMERCE_RETURN = {
  pathname: '/dashboard',
  search: '?module=ecommerce',
};

export default function AddToCartButton({
  productId,
  quantity = 1,
  children = 'Agregar al carrito',
  className = '',
}) {
  const { addItem } = useCart();
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [requiresSignIn, setRequiresSignIn] = useState(false);

  const addProduct = () => {
    addItem(productId, quantity);
    setRequiresSignIn(!localStorage.getItem('authToken'));
    setShowConfirmation(true);
  };

  return (
    <>
      <button type="button" onClick={addProduct} className={className}>
        {children}
      </button>
      {showConfirmation && createPortal(
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-auth-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h2 id="cart-auth-title" className="text-xl font-semibold text-slate-900">
              Producto agregado
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Acabas de agregar el producto al carrito.
            </p>
            {requiresSignIn && (
              <p className="mt-2 rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-900">
                Debes iniciar sesión para finalizar tu compra. Usa una cuenta cuyo documento coincida con tu perfil de cliente.
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-3">
              {requiresSignIn ? (
                <>
                  <Link
                    to="/login"
                    state={{ from: ECOMMERCE_RETURN }}
                    className="rounded-full bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    Iniciar sesión
                  </Link>
                  <Link
                    to="/?register=1"
                    className="rounded-full border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700"
                  >
                    Crear cuenta
                  </Link>
                </>
              ) : (
                <Link
                  to="/carrito"
                  className="rounded-full bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Ver carrito
                </Link>
              )}
              <button
                type="button"
                onClick={() => setShowConfirmation(false)}
                className="rounded-full px-4 py-2.5 text-sm font-semibold text-slate-600"
              >
                Seguir explorando
              </button>
            </div>
          </section>
        </div>,
        document.body
      )}    </>
  );
}
