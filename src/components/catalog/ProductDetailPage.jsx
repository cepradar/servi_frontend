import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import { resolveApiAssetUrl } from '../../config/env';
import AddToCartButton from './AddToCartButton';

const PLACEHOLDER_IMAGE = '/product-placeholder.svg';
const currencyFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 2,
});

export default function ProductDetailPage() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [status, setStatus] = useState('loading');
  const [image, setImage] = useState(PLACEHOLDER_IMAGE);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    axiosClient.get(`/api/public/productos/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then(({ data }) => {
        setProduct(data);
        setImage(resolveApiAssetUrl(data.imageUrl) || PLACEHOLDER_IMAGE);
        setQuantity(1);
        setStatus('ready');
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setStatus(error.response?.status === 404 ? 'not-found' : 'error');
        }
      });
    return () => controller.abort();
  }, [id]);

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <Link to="/#productos" className="text-sm font-semibold text-slate-700 hover:underline">
          ← Volver al catálogo
        </Link>
        {status === 'loading' && <p role="status" className="py-16 text-center">Cargando producto...</p>}
        {status === 'error' && <p role="alert" className="py-16 text-center text-red-700">No fue posible cargar el producto. Inténtalo nuevamente.</p>}
        {status === 'not-found' && (
          <div className="py-16 text-center">
            <h1 className="text-2xl font-semibold text-slate-900">Producto no encontrado</h1>
            <p className="mt-2 text-slate-600">Este producto no está disponible en el catálogo.</p>
          </div>
        )}
        {status === 'ready' && product && (
          <article className="mt-6 grid overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm md:grid-cols-2">
            <img
              src={image}
              alt={`Fotografía de ${product.name}`}
              onError={() => setImage(PLACEHOLDER_IMAGE)}
              className="h-72 w-full bg-slate-100 object-contain p-5 md:h-full md:min-h-96"
            />
            <div className="p-6 sm:p-9">
              {product.categoryName && <p className="text-sm font-medium text-slate-500">{product.categoryName}</p>}
              <h1 className="mt-2 text-3xl font-semibold text-slate-900">{product.name}</h1>
              <p className="mt-5 text-2xl font-semibold text-slate-800">{currencyFormatter.format(product.price)}</p>
              {product.description && <p className="mt-6 whitespace-pre-line leading-7 text-slate-600">{product.description}</p>}
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                  Cantidad
                  <input
                    type="number"
                    min="1"
                    max="99"
                    value={quantity}
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      if (Number.isInteger(next) && next >= 1 && next <= 99) setQuantity(next);
                    }}
                    className="w-20 rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>
                <AddToCartButton
                  productId={product.id}
                  quantity={quantity}
                  className="rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white"
                />
              </div>
            </div>
          </article>
        )}
      </div>
    </main>
  );
}
