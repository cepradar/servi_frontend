import React, { useEffect, useState } from 'react';
import api from './utils/axiosConfig';
import { usePermissions } from './utils/PermissionsContext';

const EMPTY = {
  codigo: '', nombre: '', razonSocial: '', nit: '', direccion: '', ciudad: '', telefono: '', correo: '',
  responsabilidadFiscal: 'R-99-PN', prefijo: '', consecutivo: 0, rangoDesde: 1, rangoHasta: 999999999,
  resolucionNumero: '', resolucionFecha: '', vigenciaDesde: '', vigenciaHasta: '', vigenciaMeses: 12,
  claveTecnica: '', ambiente: 'PRUEBAS', habilitado: true, activo: true,
  predeterminado: false, proximoNumero: 1, proximaFactura: '',
};

export default function EnvasesFacturacionPanel() {
  const { permissions } = usePermissions();
  const canWrite = permissions.includes('config.billing.write');
  const [items, setItems] = useState([]);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const response = await api.get('/api/envases-facturacion');
    setItems(Array.isArray(response.data) ? response.data : []);
  };

  useEffect(() => {
    load().catch(() => setError('No se pudieron cargar los envases facturadores.'));
  }, []);

  const start = (item = null) => {
    setEditing(item);
    setForm(item ? { ...EMPTY, ...item, resolucionFecha: item.resolucionFecha || '' } : EMPTY);
    setError('');
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setEditing(null);
    setError('');
  };

  const change = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      ...form,
      codigo: form.codigo.trim().toUpperCase(),
      prefijo: form.prefijo.trim().toUpperCase(),
      consecutivo: Number(form.consecutivo),
      rangoDesde: Number(form.rangoDesde),
      rangoHasta: Number(form.rangoHasta),
      vigenciaMeses: form.vigenciaMeses === '' ? null : Number(form.vigenciaMeses),
      resolucionFecha: form.resolucionFecha || null,
      vigenciaDesde: form.vigenciaDesde || null,
      vigenciaHasta: form.vigenciaHasta || null,
    };
    try {
      if (editing) await api.put(`/api/envases-facturacion/${editing.id}`, payload);
      else await api.post('/api/envases-facturacion', payload);
      await load();
      close();
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.response?.data?.error || 'No se pudo guardar el envase.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`¿Eliminar el envase ${item.nombre}?`)) return;
    try {
      await api.delete(`/api/envases-facturacion/${item.id}`);
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.response?.data?.error || 'No se pudo eliminar el envase.');
    }
  };

  const field = (name, label, options = {}) => (
    <div className={options.wide ? 'sm:col-span-2' : ''}>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
      <input
        name={name}
        type={options.type || 'text'}
        min={options.min}
        value={form[name] ?? ''}
        onChange={change}
        required={options.required}
        className="w-full h-9 px-3 text-sm border border-gray-300 rounded-lg"
      />
    </div>
  );

  return (
    <section className="border border-gray-200 rounded-lg p-4 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-gray-700">Envases facturadores</h4>
          <p className="text-xs text-gray-500">El prefijo y rango son los autorizados por la DIAN; no usan numeración de ventas ni órdenes.</p>
        </div>
        {canWrite && <button type="button" onClick={() => start()} className="h-8 px-3 bg-blue-600 text-white text-sm rounded">Nuevo envase</button>}
      </div>

      {error && !open && <div className="text-xs text-red-600">{error}</div>}

      <div className="divide-y border rounded-lg">
        {items.map((item) => (
          <div key={item.id} className="p-3 flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm text-gray-800">{item.nombre}</span>
                <span className="font-mono text-xs bg-gray-100 px-1.5 py-0.5 rounded">{item.codigo}</span>
              </div>
              <p className="text-xs text-gray-500">{item.razonSocial} · {item.nit} · {item.prefijo} / siguiente {item.proximoNumero}</p>
              <p className={`text-xs ${item.activo && item.habilitado ? 'text-green-700' : 'text-amber-700'}`}>
                {item.activo && item.habilitado ? 'Activo' : 'No disponible para emitir'}
              </p>
            </div>
            {canWrite && <div className="flex gap-2">
              <button type="button" onClick={() => start(item)} className="text-sm text-blue-600">Editar</button>
              <button type="button" onClick={() => remove(item)} className="text-sm text-red-600">Eliminar</button>
            </div>}
          </div>
        ))}
        {items.length === 0 && <p className="p-4 text-sm text-gray-400">No hay envases facturadores.</p>}
      </div>

      {open && (
        <form onSubmit={save} className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t pt-4">
          {field('codigo', 'Código', { required: true })}
          {field('nombre', 'Nombre del envase', { required: true })}
          {field('razonSocial', 'Razón social', { required: true })}
          {field('nit', 'NIT', { required: true })}
          {field('direccion', 'Dirección')}
          {field('ciudad', 'Ciudad')}
          {field('telefono', 'Teléfono')}
          {field('correo', 'Correo')}
          <label className="text-xs font-medium text-gray-600">Responsabilidad fiscal
            <select name="responsabilidadFiscal" value={form.responsabilidadFiscal} onChange={change} className="mt-1 w-full h-9 px-3 text-sm border border-gray-300 rounded-lg">
              <option value="R-99-PN">R-99-PN · no obligado a facturar</option>
              <option value="O-48">O-48 · responsable de IVA</option>
            </select>
          </label>
          <label className="text-xs font-medium text-gray-600">Ambiente DIAN
            <select name="ambiente" value={form.ambiente} onChange={change} className="mt-1 w-full h-9 px-3 text-sm border border-gray-300 rounded-lg">
              <option value="PRUEBAS">Pruebas</option>
              <option value="PRODUCCION">Producción</option>
            </select>
          </label>
          {field('prefijo', 'Prefijo DIAN', { required: true })}
          {field('consecutivo', 'Último consecutivo DIAN utilizado', { type: 'number', min: 0, required: true })}
          {field('rangoDesde', 'Rango desde', { type: 'number', min: 1, required: true })}
          {field('rangoHasta', 'Rango hasta', { type: 'number', min: 1, required: true })}
          {field('resolucionNumero', 'Resolución DIAN', { required: form.habilitado })}
          {field('resolucionFecha', 'Fecha resolución DIAN', { type: 'date', required: form.habilitado })}
          {field('vigenciaDesde', 'Vigencia desde', { type: 'date', required: form.habilitado })}
          {field('vigenciaHasta', 'Vigencia hasta', { type: 'date', required: form.habilitado })}
          {field('claveTecnica', 'Clave técnica DIAN', { required: form.habilitado, wide: true })}
          {field('vigenciaMeses', 'Vigencia DIAN (meses)', { type: 'number', min: 1, required: form.habilitado })}
          <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" name="habilitado" checked={form.habilitado} onChange={change} /> Habilitado</label>
          <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" name="activo" checked={form.activo} onChange={change} /> Activo</label>
          {error && <div className="sm:col-span-2 text-xs text-red-600">{error}</div>}
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" onClick={close} className="h-8 px-3 border rounded text-sm">Cancelar</button>
            <button type="submit" disabled={saving} className="h-8 px-4 bg-green-600 text-white rounded text-sm disabled:opacity-60">{saving ? 'Guardando…' : 'Guardar envase'}</button>
          </div>
        </form>
      )}
    </section>
  );
}
