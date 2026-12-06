import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import { useCart } from '../../context/useCart';
import { resolveApiAssetUrl } from '../../config/env';
import NequiPayment from './NequiPayment';

const CURRENCY = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 2 });
const PLACEHOLDER_IMAGE = '/product-placeholder.svg';
const KEY_STORAGE = 'serviprada-checkout-attempt';
const FINGERPRINT_STORAGE = 'serviprada-checkout-fingerprint';

function createAttemptKey() {
  if (!globalThis.crypto?.randomUUID) {
    throw new Error('Este navegador no permite generar una clave segura para confirmar la compra.');
  }
  return globalThis.crypto.randomUUID();
}

function getAttemptKey(fingerprint) {
  const existingKey = sessionStorage.getItem(KEY_STORAGE);
  const existingFingerprint = sessionStorage.getItem(FINGERPRINT_STORAGE);
  if (existingKey && existingFingerprint === fingerprint) return existingKey;

  const key = createAttemptKey();
  sessionStorage.setItem(KEY_STORAGE, key);
  sessionStorage.setItem(FINGERPRINT_STORAGE, fingerprint);
  return key;
}

export default function CheckoutPage() {
  const { items, clearCart, storageError } = useCart();
  const fingerprint = useMemo(
    () => JSON.stringify([...items].sort((a, b) => a.productId.localeCompare(b.productId))),
    [items]
  );
  const [attemptKey, setAttemptKey] = useState(() => (items.length ? getAttemptKey(fingerprint) : ''));
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    if (items.length && fingerprint) setAttemptKey(getAttemptKey(fingerprint));
  }, [fingerprint, items.length]);

  useEffect(() => {
    const controller = new AbortController();
    if (!items.length || confirmation) {
      setProducts([]);
      setLoading(false);
      return () => controller.abort();
    }
    setLoading(true);
    setError('');
    Promise.all(items.map(async (item) => {
      const { data } = await axiosClient.get(
        `/api/public/productos/${encodeURIComponent(item.productId)}`,
        { signal: controller.signal }
      );
      return { ...data, quantity: item.quantity };
    }))
      .then(setProducts)
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          console.error('No se pudo preparar el checkout:', requestError);
          setProducts([]);
          setError(requestError.response?.status === 404
            ? 'Un producto del carrito dejó de estar disponible. Regresa al carrito y retíralo.'
            : 'No fue posible actualizar los precios. Inténtalo nuevamente.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [fingerprint, items, refreshVersion, confirmation]);

  const totalCents = products.reduce(
    (total, product) => total + Math.round(Number(product.price) * 100) * product.quantity,
    0
  );

  const submitCheckout = async () => {
    if (submitting || loading || error || !products.length || products.length !== items.length) return;
    setSubmitting(true);
    setError('');
    try {
      const response = await axiosClient.post('/api/ventas/checkout', {
        idempotencyKey: attemptKey,
        items: products.map((product) => ({
          productId: product.id,
          quantity: product.quantity,
          expectedUnitPrice: Number(product.price).toFixed(2),
        })),
      });
      setConfirmation(response.data);
      clearCart();
      sessionStorage.removeItem(KEY_STORAGE);
      sessionStorage.removeItem(FINGERPRINT_STORAGE);
    } catch (requestError) {
      console.error('Error al confirmar el checkout:', requestError);
      if (requestError.response?.data?.code === 'PRICE_CHANGED') {
        setError('El precio cambió antes de registrar la venta. Hemos actualizado el catálogo; revisa el nuevo total y vuelve a confirmar.');
        setRefreshVersion((version) => version + 1);
      } else {
        setError(requestError.response?.data?.message || 'No se pudo registrar la compra. Tu carrito se conservó.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmation) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
        <section className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
          <p className="landing-kicker">Solicitud registrada</p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-900">Gracias por tu compra</h1>
          <p className="mt-3 text-slate-600">La venta quedó registrada y pendiente de pago. Puedes pagarla ahora con Nequi.</p>
          <dl className="mt-6 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
            <div><dt className="text-xs text-slate-500">Referencia</dt><dd className="font-semibold text-slate-900">{confirmation.reference}</dd></div>
            <div><dt className="text-xs text-slate-500">Estado</dt><dd className="font-semibold text-slate-900">{confirmation.status}</dd></div>
            <div><dt className="text-xs text-slate-500">Fecha</dt><dd className="font-semibold text-slate-900">{new Date(confirmation.date).toLocaleString('es-CO')}</dd></div>
            <div><dt className="text-xs text-slate-500">Total calculado por el servidor</dt><dd className="font-semibold text-slate-900">{CURRENCY.format(confirmation.total)}</dd></div>
          </dl>
          <ul className="mt-5 divide-y divide-slate-200">
            {confirmation.items.map((item) => (
              <li key={item.productId} className="flex justify-between gap-4 py-3 text-sm">
                <span>{item.productName} × {item.quantity}</span>
                <span>{CURRENCY.format(item.subtotal)}</span>
              </li>
            ))}
          </ul>
          <NequiPayment saleReference={confirmation.reference} />
          <Link to="/#productos" className="mt-6 inline-flex rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white">Volver al catálogo</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
      <section className="mx-auto max-w-3xl">
        <Link to="/carrito" className="text-sm font-semibold text-slate-700 hover:underline">← Volver al carrito</Link>
        <h1 className="mt-4 text-3xl font-semibold text-slate-900">Confirmar compra</h1>
        <p className="mt-2 text-sm text-slate-600">La compra se asociará al perfil de cliente cuyo documento coincida con la cédula/NIT de tu cuenta. En esta etapa no solicitaremos una dirección de entrega.</p>
        {storageError && <p role="status" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{storageError}</p>}
        {loading && <p role="status" className="py-10 text-center">Consultando productos y precios vigentes...</p>}
        {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-4 text-red-800">{error}</p>}
        {!loading && !error && items.length === 0 && (
          <div className="mt-6 rounded-xl bg-white p-6 text-slate-700">
            No hay productos para confirmar. <Link to="/#productos" className="font-semibold underline">Explora el catálogo.</Link>
          </div>
        )}
        {!loading && !error && products.length > 0 && (
          <>
            <div className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-4">
              {products.map((product) => (
                <article key={product.id} className="flex items-center gap-4 py-4">
                  <img
                    src={product.imageUrl ? resolveApiAssetUrl(product.imageUrl) : PLACEHOLDER_IMAGE}
                    alt={`Fotografía de ${product.name}`}
                    onError={(event) => { event.currentTarget.src = PLACEHOLDER_IMAGE; }}
                    className="h-16 w-16 rounded-lg bg-slate-100 object-contain p-1"
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="font-semibold text-slate-900">{product.name}</h2>
                    <p className="text-sm text-slate-600">{product.quantity} × {CURRENCY.format(product.price)}</p>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{CURRENCY.format(Number(product.price) * product.quantity)}</p>
                </article>
              ))}
            </div>
            <div className="mt-5 rounded-2xl bg-white p-5">
              <p className="flex justify-between text-lg font-semibold text-slate-900">
                <span>Total vigente</span><span>{CURRENCY.format(totalCents / 100)}</span>
              </p>
              <p className="mt-2 text-xs text-slate-500">El servidor volverá a validar productos, existencias y precios. No hay costo de envío ni pago en línea habilitado.</p>
              <button
                type="button"
                onClick={submitCheckout}
                disabled={submitting || !attemptKey || products.length !== items.length}
                className="mt-5 w-full rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? 'Registrando venta...' : 'Confirmar compra'}
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
