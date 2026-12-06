import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import ProductCatalog from './catalog/ProductCatalog';

const currencyFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 2,
});

export default function EcommerceModule() {
  const [purchases, setPurchases] = useState([]);
  const [loadingPurchases, setLoadingPurchases] = useState(true);
  const [purchaseError, setPurchaseError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    axiosClient.get('/api/ventas/mis-compras', { signal: controller.signal })
      .then(({ data }) => setPurchases(Array.isArray(data) ? data : []))
      .catch((error) => {
        if (!controller.signal.aborted) {
          console.error('No se pudieron cargar las compras propias:', error);
          setPurchaseError('No fue posible consultar tus compras. Inténtalo nuevamente.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingPurchases(false);
      });
    return () => controller.abort();
  }, []);

  return (
    <section className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-2xl bg-white p-5 shadow-sm sm:p-7">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Tienda SERVIPRADA</p>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900">Ecommerce</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Explora el catálogo, conserva tu carrito y revisa el estado de tus compras.
          </p>
        </div>
        <Link
          to="/carrito"
          className="rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white"
        >
          Abrir carrito
        </Link>
      </header>

      <section aria-labelledby="own-purchases-title" className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
        <h2 id="own-purchases-title" className="text-lg font-semibold text-slate-900">Mis compras</h2>
        {loadingPurchases && <p role="status" className="mt-3 text-sm text-slate-600">Cargando tus compras...</p>}
        {purchaseError && <p role="alert" className="mt-3 text-sm text-red-700">{purchaseError}</p>}
        {!loadingPurchases && !purchaseError && purchases.length === 0 && (
          <p className="mt-3 text-sm text-slate-600">Aún no tienes compras registradas.</p>
        )}
        {!loadingPurchases && !purchaseError && purchases.length > 0 && (
          <ul className="mt-4 divide-y divide-slate-200">
            {purchases.map((purchase) => (
              <li key={purchase.reference} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap justify-between gap-x-6 gap-y-2">
                  <div>
                    <p className="font-medium text-slate-900">{purchase.reference}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {new Date(purchase.date).toLocaleString('es-CO')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-slate-900">{currencyFormatter.format(purchase.total)}</p>
                    <p className="mt-1 text-sm text-slate-600">{purchase.status}</p>
                  </div>
                </div>
                <ul className="mt-3 space-y-1 text-sm text-slate-600">
                  {purchase.items.map((item) => (
                    <li key={item.productId}>{item.productName} × {item.quantity}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ProductCatalog />
    </section>
  );
}
