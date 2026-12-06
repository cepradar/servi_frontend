import React, { useEffect, useMemo, useState } from 'react';
import axiosClient from '../../api/axiosClient';

const currencyFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

function buildServiceWhatsappLink(phoneDigits, service, companyName) {
  if (!phoneDigits) return '';
  const lines = [
    `Hola${companyName ? ` ${companyName}` : ''}, quiero solicitar el siguiente servicio:`,
    `• Servicio: ${service.name}`,
  ];
  if (service.applianceTypeName) lines.push(`• Electrodoméstico: ${service.applianceTypeName}`);
  if (service.basePrice != null) lines.push(`• Precio base: ${currencyFormatter.format(service.basePrice)}`);
  lines.push('Quedo atento para agendar la visita y generar la orden de servicio.');
  return `https://wa.me/${phoneDigits}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export default function ServiceCatalog({ phoneDigits, companyName }) {
  const [services, setServices] = useState([]);
  const [allApplianceTypes, setAllApplianceTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState('');
  const [applianceType, setApplianceType] = useState('');
  const [serviceCategory, setServiceCategory] = useState('');
  const [sort, setSort] = useState('name-asc');

  useEffect(() => {
    const controller = new AbortController();
    axiosClient.get('/api/public/servicios', { signal: controller.signal })
      .then(({ data }) => setServices(Array.isArray(data) ? data : []))
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    axiosClient.get('/api/public/productos/tipos-electrodomestico', { signal: controller.signal })
      .then(({ data }) => setAllApplianceTypes(Array.isArray(data) ? data.map((type) => type.name) : []))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const applianceTypes = useMemo(
    () => [...new Set([...allApplianceTypes, ...services.map((service) => service.applianceTypeName)].filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'es')),
    [services, allApplianceTypes]
  );

  const serviceCategories = useMemo(
    () => [...new Set(services.map((service) => service.category).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'es')),
    [services]
  );

  const visibleServices = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = services.filter((service) => (
      (!applianceType || service.applianceTypeName === applianceType)
      && (!serviceCategory || service.category === serviceCategory)
      && (!term
        || `${service.name || ''} ${service.description || ''}`.toLowerCase().includes(term))
    ));
    const direction = sort.endsWith('desc') ? -1 : 1;
    return filtered.sort((a, b) => (
      sort.startsWith('price')
        ? direction * ((a.basePrice ?? 0) - (b.basePrice ?? 0))
        : direction * (a.name || '').localeCompare(b.name || '', 'es')
    ));
  }, [services, search, applianceType, serviceCategory, sort]);

  const fieldClass = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm';

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div>
        <p className="landing-kicker">Servicios</p>
        <h2 className="mt-1 text-2xl font-semibold text-slate-900">Solicita tu servicio técnico</h2>
        <p className="mt-1 text-xs text-slate-600">
          Elige un servicio y te llevamos a WhatsApp con el mensaje listo para enviar.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label>
          <span className="sr-only">Buscar servicios</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar servicio"
            className={fieldClass}
          />
        </label>
        <label>
          <span className="sr-only">Filtrar servicios por categoría</span>
          <select value={serviceCategory} onChange={(event) => setServiceCategory(event.target.value)} className={fieldClass}>
            <option value="">Todas las categorías</option>
            {serviceCategories.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Filtrar servicios por electrodoméstico</span>
          <select value={applianceType} onChange={(event) => setApplianceType(event.target.value)} className={fieldClass}>
            <option value="">Todos los electrodomésticos</option>
            {applianceTypes.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Ordenar servicios</span>
          <select value={sort} onChange={(event) => setSort(event.target.value)} className={fieldClass}>
            <option value="name-asc">Nombre: A a Z</option>
            <option value="name-desc">Nombre: Z a A</option>
            <option value="price-asc">Precio: menor a mayor</option>
            <option value="price-desc">Precio: mayor a menor</option>
          </select>
        </label>
      </div>

      {!phoneDigits && !loading && (
        <p role="status" className="text-sm text-amber-800">
          El contacto de WhatsApp aún no está configurado; no es posible enviar solicitudes.
        </p>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {loading && <p role="status" className="py-10 text-center text-slate-600">Cargando servicios...</p>}
        {!loading && error && (
          <p role="alert" className="rounded-xl bg-red-50 p-5 text-center text-red-800">
            No fue posible cargar los servicios. Inténtalo nuevamente.
          </p>
        )}
        {!loading && !error && visibleServices.length === 0 && (
          <p className="rounded-xl bg-white p-8 text-center text-slate-600">
            {services.length ? 'No encontramos servicios con esos criterios.' : 'No hay servicios disponibles en este momento.'}
          </p>
        )}
        {!loading && !error && visibleServices.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleServices.map((service) => {
              const href = buildServiceWhatsappLink(phoneDigits, service, companyName);
              const content = (
                <>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    {[service.category, service.applianceTypeName].filter(Boolean).join(' · ') || 'Servicio'}
                  </p>
                  <h3 className="mt-1 text-base font-semibold text-slate-900">{service.name}</h3>
                  {service.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">{service.description}</p>
                  )}
                  <p className="mt-2 text-sm font-semibold text-slate-800">
                    Desde {currencyFormatter.format(service.basePrice ?? 0)}
                  </p>
                  <span className="mt-3 inline-flex text-xs font-semibold text-emerald-700 underline">
                    Solicitar por WhatsApp
                  </span>
                </>
              );
              const cardClass = 'landing-card block rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:-translate-y-0.5';
              return href ? (
                <a
                  key={service.id}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Solicitar ${service.name} por WhatsApp`}
                  className={cardClass}
                >
                  {content}
                </a>
              ) : (
                <div key={service.id} className={`${cardClass} opacity-70`}>{content}</div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
