import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import { resolveApiAssetUrl } from '../../config/env';
import { useCart } from '../../context/useCart';
import AddToCartButton from './AddToCartButton';

const PLACEHOLDER_IMAGE = '/product-placeholder.svg';
const currencyFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 2,
});

function ProductImage({ product, className = '' }) {
  const resolvedImageUrl = resolveApiAssetUrl(product.imageUrl);
  const [src, setSrc] = useState(resolvedImageUrl || PLACEHOLDER_IMAGE);

  useEffect(() => {
    setSrc(resolvedImageUrl || PLACEHOLDER_IMAGE);
  }, [resolvedImageUrl]);

  return (
    <img
      src={src}
      alt={product.name ? `Fotografía de ${product.name}` : 'Producto sin fotografía'}
      className={className}
      loading="lazy"
      onError={() => setSrc(PLACEHOLDER_IMAGE)}
    />
  );
}

export default function ProductCatalog({ embedded = false }) {
  const { itemCount } = useCart();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [applianceTypeId, setApplianceTypeId] = useState('');
  const [applianceTypes, setApplianceTypes] = useState([]);
  const [sort, setSort] = useState('name-asc');
  const [page, setPage] = useState(0);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryError, setCategoryError] = useState(false);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(0);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    axiosClient.get('/api/public/productos/categorias', { signal: controller.signal })
      .then(({ data }) => setCategories(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setCategories([]);
          setCategoryError(true);
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    axiosClient.get('/api/public/productos/tipos-electrodomestico', { signal: controller.signal })
      .then(({ data }) => setApplianceTypes(Array.isArray(data) ? data : []))
      .catch(() => {
        if (!controller.signal.aborted) setApplianceTypes([]);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const [sortBy, direction] = sort.split('-');
    const params = { search, page, size: embedded ? 8 : 12, sortBy, direction };
    if (categoryId) params.categoryId = categoryId;
    if (applianceTypeId) params.applianceTypeId = applianceTypeId;
    setLoading(true);
    setError(false);
    axiosClient.get('/api/public/productos', { params, signal: controller.signal })
      .then(({ data }) => {
        setProducts(data.content || []);
        setTotalPages(data.totalPages || 0);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setProducts([]);
          setTotalPages(0);
          setError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [search, categoryId, applianceTypeId, sort, page, embedded]);


  const updateFilter = (setter) => (value) => {
    setter(value);
    setPage(0);
  };

  const selectClass = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm';
  const rootProps = embedded
    ? { className: 'flex h-full min-h-0 flex-col gap-3' }
    : { id: 'productos', className: 'relative mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 md:px-10' };
  const Root = embedded ? 'div' : 'section';

  return (
    <Root {...rootProps}>
      <div className={embedded ? 'flex flex-wrap items-end justify-between gap-2' : 'mb-6'}>
        <div>
          <p className="landing-kicker">Catálogo</p>
          <h2 className={embedded ? 'mt-1 text-2xl font-semibold text-slate-900' : 'mt-2 text-3xl font-semibold text-slate-900'}>
            {embedded ? 'Productos' : 'Nuestros productos'}
          </h2>
          {!embedded && (
            <p className="mt-2 text-sm text-slate-600">Explora los productos disponibles en nuestro inventario.</p>
          )}
        </div>
        <Link
          to="/carrito"
          className="landing-secondary-button inline-flex rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
        >
          Ver carrito ({itemCount})
        </Link>
      </div>

      <div className={`grid gap-3 sm:grid-cols-2 ${embedded ? 'lg:grid-cols-4' : 'mb-6 lg:grid-cols-4'}`}>
        <label>
          <span className="sr-only">Buscar productos por nombre</span>
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Buscar por nombre o descripción"
            className={selectClass}
          />
        </label>
        <label>
          <span className="sr-only">Filtrar por categoría</span>
          <select
            value={categoryId}
            onChange={(event) => updateFilter(setCategoryId)(event.target.value)}
            className={selectClass}
          >
            <option value="">Todas las categorías</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Filtrar por tipo de electrodoméstico</span>
          <select
            value={applianceTypeId}
            onChange={(event) => updateFilter(setApplianceTypeId)(event.target.value)}
            className={selectClass}
          >
            <option value="">Todos los electrodomésticos</option>
            {applianceTypes.map((type) => (
              <option key={type.id} value={type.id}>{type.name}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Ordenar productos</span>
          <select
            value={sort}
            onChange={(event) => updateFilter(setSort)(event.target.value)}
            className={selectClass}
          >
            <option value="name-asc">Nombre: A a Z</option>
            <option value="name-desc">Nombre: Z a A</option>
            <option value="price-asc">Precio: menor a mayor</option>
            <option value="price-desc">Precio: mayor a menor</option>
          </select>
        </label>
      </div>

      <div className={embedded ? 'min-h-0 flex-1 overflow-y-auto pr-1' : ''}>
        {categoryError && (
          <p role="status" className="mb-4 text-sm text-amber-800">
            No fue posible cargar las categorías; puedes seguir explorando todos los productos.
          </p>
        )}
        {loading && <p role="status" className="py-10 text-center text-slate-600">Cargando productos...</p>}
        {!loading && error && (
          <p role="alert" className="rounded-xl bg-red-50 p-5 text-center text-red-800">
            No fue posible cargar el catálogo. Verifica tu conexión e inténtalo nuevamente.
          </p>
        )}
        {!loading && !error && products.length === 0 && (
          <p className="rounded-xl bg-white p-8 text-center text-slate-600">
            {search || categoryId || applianceTypeId
              ? 'No encontramos productos con esos criterios.'
              : 'No hay productos disponibles en este momento.'}
          </p>
        )}

        {!loading && !error && products.length > 0 && (
          <>
            <div className={embedded ? 'grid grid-cols-2 gap-3 lg:grid-cols-4' : 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3'}>
              {products.map((product) => (
                <article key={product.id} className="landing-card overflow-hidden rounded-2xl bg-white">
                  <ProductImage
                    product={product}
                    className={embedded
                      ? 'h-28 w-full bg-slate-100 object-contain p-2'
                      : 'h-56 w-full bg-slate-100 object-contain p-3'}
                  />
                  <div className={embedded ? 'p-3' : 'p-5'}>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      {[product.categoryName || 'Producto', product.applianceTypeName].filter(Boolean).join(' · ')}
                    </p>
                    <h3 className={embedded ? 'mt-1 line-clamp-2 text-sm font-semibold text-slate-900' : 'mt-1 text-lg font-semibold text-slate-900'}>
                      {product.name}
                    </h3>
                    <p className="mt-2 font-semibold text-slate-800">{currencyFormatter.format(product.price)}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Link
                        to={`/productos/${encodeURIComponent(product.id)}`}
                        className="landing-secondary-button inline-flex rounded-full border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                      >
                        Ver detalles
                      </Link>
                      <AddToCartButton
                        productId={product.id}
                        className="landing-primary-button inline-flex rounded-full bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Agregar
                      </AddToCartButton>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            {totalPages > 1 && (
              <nav className="mt-5 flex items-center justify-center gap-4" aria-label="Paginación del catálogo">
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.max(0, current - 1))}
                  disabled={page === 0}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm disabled:opacity-50"
                >
                  Anterior
                </button>
                <span className="text-sm text-slate-600">Página {page + 1} de {totalPages}</span>
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.min(totalPages - 1, current + 1))}
                  disabled={page + 1 >= totalPages}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm disabled:opacity-50"
                >
                  Siguiente
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </Root>
  );
}