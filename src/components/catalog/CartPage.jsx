import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import { useCart } from '../../context/useCart';
import { resolveApiAssetUrl } from '../../config/env';

const PLACEHOLDER_IMAGE = '/product-placeholder.svg';
const currencyFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 2,
});

export default function CartPage({ embedded = false }) {
  const { items, itemCount, storageError, setQuantity, removeItem } = useCart();
  const [products, setProducts] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const cartFingerprint = JSON.stringify(items);
  const catalogUrl = localStorage.getItem('authToken') ? '/dashboard?module=ecommerce' : '/#productos';

  useEffect(() => {
    const controller = new AbortController();
    if (items.length === 0) {
      setProducts({});
      setLoading(false);
      setError('');
      return () => controller.abort();
    }

    setLoading(true);
    setError('');
    Promise.all(items.map(async (item) => {
      try {
        const { data } = await axiosClient.get(
          `/api/public/productos/${encodeURIComponent(item.productId)}`,
          { signal: controller.signal }
        );
        return [item.productId, data];
      } catch (requestError) {
        if (requestError.response?.status === 404) return [item.productId, null];
        throw requestError;
      }
    }))
      .then((entries) => setProducts(Object.fromEntries(entries)))
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          console.error('Error al actualizar los precios del carrito:', requestError);
          setError('No fue posible actualizar los productos. Inténtalo nuevamente.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [cartFingerprint, items]);

  const totalCents = useMemo(() => items.reduce((total, item) => {
    const product = products[item.productId];
    if (!product) return total;
    return total + Math.round(Number(product.price) * 100) * item.quantity;
  }, 0), [items, products]);

  return (
    <div className={embedded ? 'bg-slate-50' : 'min-h-screen bg-slate-50 px-4 py-10 sm:px-6'}>
      <div className="mx-auto max-w-5xl">
        <Link to={catalogUrl} className="text-sm font-semibold text-slate-700 hover:underline">← Continuar comprando</Link>
        <h1 className="mt-4 text-3xl font-semibold text-slate-900">Tu carrito</h1>
        <p className="mt-1 text-sm text-slate-600">{itemCount} artículo(s)</p>
        {storageError && <p role="status" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{storageError}</p>}
        {loading && <p role="status" className="py-10 text-center">Actualizando productos y precios vigentes...</p>}
        {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-4 text-red-800">{error}</p>}
        {!loading && !error && items.length === 0 && (
          <div className="mt-8 rounded-2xl bg-white p-8 text-center">
            <p className="text-slate-600">Tu carrito está vacío.</p>
            <Link to={catalogUrl} className="mt-4 inline-flex rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white">
              Explorar productos
            </Link>
          </div>
        )}
        {!loading && !error && items.length > 0 && (
          <>
            <div className="mt-6 space-y-3">
              {items.map((item) => {
                const product = products[item.productId];
                return (
                  <article key={item.productId} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[112px_1fr_auto] sm:items-center">
                    <img
                      src={product?.imageUrl ? resolveApiAssetUrl(product.imageUrl) : PLACEHOLDER_IMAGE}
                      alt={product ? `Fotografía de ${product.name}` : 'Producto no disponible'}
                      onError={(event) => { event.currentTarget.src = PLACEHOLDER_IMAGE; }}
                      className="h-24 w-28 rounded-lg bg-slate-100 object-contain p-2"
                    />
                    <div className="min-w-0">
                      {product ? (
                        <>
                          <h2 className="font-semibold text-slate-900">{product.name}</h2>
                          <p className="mt-1 text-sm text-slate-600">Precio vigente: {currencyFormatter.format(product.price)}</p>
                          <p className="mt-1 text-sm font-medium text-slate-800">
                            Subtotal: {currencyFormatter.format(Number(product.price) * item.quantity)}
                          </p>
                        </>
                      ) : (
                        <>
                          <h2 className="font-semibold text-red-800">Producto no disponible</h2>
                          <p className="mt-1 text-sm text-slate-600">Retíralo del carrito para continuar.</p>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-2 sm:justify-end">
                      {product && (
                        <>
                          <button
                            type="button"
                            onClick={() => setQuantity(item.productId, Math.max(1, item.quantity - 1))}
                            disabled={item.quantity <= 1}
                            aria-label={`Disminuir cantidad de ${product.name}`}
                            className="h-9 w-9 rounded-lg border border-slate-300 disabled:opacity-40"
                          >−</button>
                          <span className="w-8 text-center" aria-label="Cantidad">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => setQuantity(item.productId, Math.min(99, item.quantity + 1))}
                            disabled={item.quantity >= 99}
                            aria-label={`Aumentar cantidad de ${product.name}`}
                            className="h-9 w-9 rounded-lg border border-slate-300 disabled:opacity-40"
                          >+</button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => removeItem(item.productId)}
                        className="ml-2 text-sm font-semibold text-red-700 hover:underline"
                      >
                        Quitar
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
              <p className="flex justify-between gap-4 text-lg font-semibold text-slate-900">
                <span>Total estimado</span><span>{currencyFormatter.format(totalCents / 100)}</span>
              </p>
              <p className="mt-2 text-xs text-slate-500">El total definitivo se recalcula en el servidor al confirmar. No incluye envío ni pago en línea.</p>
              <Link
                to="/checkout"
                className="mt-5 inline-flex w-full justify-center rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white sm:w-auto"
              >
                Continuar al checkout
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
