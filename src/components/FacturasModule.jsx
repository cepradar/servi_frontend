import React, { useState, useEffect, useCallback } from 'react';
import api from './utils/axiosConfig';
import { usePermissions } from './utils/PermissionsContext';

const BADGE = {
  APROBADA: 'bg-amber-100 text-amber-900',
  RECHAZADA: 'bg-red-100 text-red-700',
  PENDIENTE: 'bg-yellow-100 text-yellow-800',
};

const formatoCOP = (v) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 2 }).format(v || 0);

const FacturasModule = () => {
  const { permissions } = usePermissions();
  const can = (c) => permissions.includes(c);
  const [facturas, setFacturas] = useState([]);
  const [pendientes, setPendientes] = useState([]);
  const [vista, setVista] = useState('emitidas');
  const [pendienteDialog, setPendienteDialog] = useState(null);
  const [filtros, setFiltros] = useState({ estado: '', desde: '', hasta: '', cliente: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [logs, setLogs] = useState(null);
  const [emailDialog, setEmailDialog] = useState(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      Object.entries(filtros).forEach(([k, v]) => { if (v) params[k] = v; });
      const [emitidasResponse, pendientesResponse] = await Promise.all([
        api.get('/api/facturacion', { params }),
        api.get('/api/facturacion/pendientes'),
      ]);
      setFacturas(Array.isArray(emitidasResponse.data) ? emitidasResponse.data : []);
      setPendientes(Array.isArray(pendientesResponse.data) ? pendientesResponse.data : []);
    } catch (e) {
      setError(e?.response?.data?.message || 'No se pudieron cargar las facturas');
    } finally {
      setLoading(false);
    }
  }, [filtros]);

  useEffect(() => { cargar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const errMsg = (e, def) => e?.response?.data?.message || def;

  const descargar = async (f, tipo) => {
    try {
      const resp = await api.get(`/api/facturacion/${f.id}/${tipo}`, { responseType: 'blob' });
      const mime = tipo === 'pdf' ? 'application/pdf' : 'application/xml';
      const url = URL.createObjectURL(new Blob([resp.data], { type: mime }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${f.consecutivo}.${tipo}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      if (tipo === 'pdf' && can('invoices.email')
          && window.confirm('Factura generada. ¿Desea enviarla por correo al cliente?')) {
        enviarCorreo(f);
      }
    } catch (e) {
      setError(errMsg(e, `No se pudo descargar el ${tipo.toUpperCase()}`));
    }
  };

  const reintentarPendiente = async (event) => {
    event.preventDefault();
    const item = pendienteDialog;
    setPendienteDialog((current) => ({ ...current, sending: true, error: '' }));
    try {
      const tipo = item.tipoOrigen === 'VENTA' ? 'venta' : 'orden';
      const { data } = await api.post(`/api/facturacion/pendientes/${tipo}/${item.origenId}/reintentar`, {
        nombre: item.nombre, apellido: item.apellido, nit: item.documento,
        email: item.email, telefono: item.telefono, direccion: item.direccion,
      });
      setMensaje(`${item.origenId}: ${data.estado}`);
      setPendienteDialog(null);
      await cargar();
    } catch (e) {
      setPendienteDialog((current) => ({ ...current, sending: false, error: errMsg(e, 'No se pudo reintentar la factura') }));
    }
  };

  const abrirReintento = (item) => {
    const partes = String(item.cliente || '').trim().split(/\s+/);
    setPendienteDialog({ ...item, nombre: partes.shift() || '', apellido: partes.join(' '), sending: false, error: '' });
  };

  const reenviar = async (f) => {
    setError(''); setMensaje('');
    try {
      const { data } = await api.post(`/api/facturacion/${f.id}/reenviar`);
      setMensaje(`${f.consecutivo}: ${data.estado}${data.mensaje ? ' — ' + data.mensaje.slice(0, 160) : ''}`);
      cargar();
    } catch (e) {
      setError(errMsg(e, 'No se pudo reintentar el envío'));
    }
  };

  const enviarCorreo = (f) => {
    setError(''); setMensaje('');
    setEmailDialog({ factura: f, email: f.email || '', error: '', sending: false });
  };

  const confirmarEnvioCorreo = async (event) => {
    event.preventDefault();
    const email = emailDialog.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEmailDialog((d) => ({ ...d, error: 'Introduce un correo válido.' }));
      return;
    }
    setEmailDialog((d) => ({ ...d, sending: true, error: '' }));
    try {
      const { data } = await api.post(`/api/facturacion/${emailDialog.factura.id}/enviar-correo`, { email });
      setMensaje(data.message);
      setEmailDialog(null);
    } catch (e) {
      setEmailDialog((d) => ({ ...d, sending: false, error: errMsg(e, 'No se pudo enviar el correo') }));
    }
  };

  const verLogs = async (f) => {
    try {
      const { data } = await api.get(`/api/facturacion/${f.id}/logs`);
      setLogs({ factura: f, items: data });
    } catch (e) {
      setError(errMsg(e, 'No se pudo cargar la bitácora'));
    }
  };

  const setF = (k) => (e) => setFiltros((p) => ({ ...p, [k]: e.target.value }));
  const btn = 'text-xs px-2 py-1 rounded border border-gray-300 hover:bg-gray-50';

  return (
    <div className="p-4 space-y-4">
      <h2 className="text-xl font-semibold text-gray-800">Facturación</h2>
      <p role="status" className="border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900">
        Los documentos PDF son internos y no acreditan validación electrónica por la DIAN. Los estados registrados requieren verificación.
      </p>

      <div className="flex border-b border-gray-200">
        <button className={`px-4 py-2 text-sm font-medium ${vista === 'emitidas' ? 'border-b-2 border-blue-600 text-blue-700' : 'text-gray-500'}`} onClick={() => setVista('emitidas')}>Emitidas ({facturas.length})</button>
        <button className={`px-4 py-2 text-sm font-medium ${vista === 'pendientes' ? 'border-b-2 border-amber-600 text-amber-700' : 'text-gray-500'}`} onClick={() => setVista('pendientes')}>Pendientes ({pendientes.length})</button>
      </div>

      {vista === 'emitidas' && <div className="flex flex-wrap gap-3 items-end bg-white p-3 rounded shadow-sm">
        <label className="text-sm">Estado
          <select value={filtros.estado} onChange={setF('estado')} className="block border rounded px-2 py-1">
            <option value="">Todos</option>
            <option value="APROBADA">Aprobada (sin verificación)</option>
            <option value="RECHAZADA">Rechazada</option>
            <option value="ENVIADA">Enviada sin validación comprobada</option>
            <option value="PENDIENTE">Pendiente</option>
          </select>
        </label>
        <label className="text-sm">Desde
          <input type="date" value={filtros.desde} onChange={setF('desde')} className="block border rounded px-2 py-1" />
        </label>
        <label className="text-sm">Hasta
          <input type="date" value={filtros.hasta} onChange={setF('hasta')} className="block border rounded px-2 py-1" />
        </label>
        <label className="text-sm">Cliente / documento
          <input value={filtros.cliente} onChange={setF('cliente')} className="block border rounded px-2 py-1" />
        </label>
        <button onClick={cargar} className="px-3 py-1.5 bg-blue-600 text-white rounded text-sm">Buscar</button>
      </div>}

      {error && <div className="bg-red-50 text-red-700 p-2 rounded text-sm">{error}</div>}
      {mensaje && <div className="bg-green-50 text-green-700 p-2 rounded text-sm">{mensaje}</div>}
      {emailDialog && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50">
          <form
            onSubmit={confirmarEnvioCorreo}
            noValidate
            className="w-full max-w-sm rounded-lg bg-white p-6 shadow-xl space-y-3"
            role="dialog"
            aria-modal="true"
            aria-label="Enviar documento por correo"
          >
            <h2 className="text-lg font-semibold text-gray-900">Enviar documento por correo</h2>
            <input
              type="email"
              autoFocus
              aria-label="Correo de destino"
              placeholder="Correo de destino"
              value={emailDialog.email}
              onChange={(e) => setEmailDialog((d) => ({ ...d, email: e.target.value }))}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
            />
            {!String(emailDialog.factura.email || '').trim() && (
              <p role="status" className="text-sm text-amber-700">
                El cliente no tiene correo registrado. Puedes indicar uno para este envío o cancelar.
              </p>
            )}
            {String(emailDialog.factura.email || '').trim()
              && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(emailDialog.factura.email).trim()) && (
                <p role="status" className="text-sm text-amber-700">
                  El correo registrado no parece válido. Corrígelo o reemplázalo para este envío.
                </p>
              )}
            {emailDialog.error && <p role="alert" className="text-sm text-red-600">{emailDialog.error}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="rounded px-4 py-2 text-sm text-gray-700 hover:bg-gray-100" onClick={() => setEmailDialog(null)}>Cancelar</button>
              <button type="submit" disabled={emailDialog.sending} className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50">
                {emailDialog.sending ? 'Enviando...' : 'Enviar'}
              </button>
            </div>
          </form>
        </div>
      )}

      {vista === 'emitidas' && <div className="bg-white rounded shadow-sm overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-left text-gray-600">
            <tr>
              <th className="px-3 py-2">Factura</th>
              <th className="px-3 py-2">Fecha</th>
              <th className="px-3 py-2">Cliente</th>
              <th className="px-3 py-2">Origen</th>
              <th className="px-3 py-2 text-right">Total</th>
              <th className="px-3 py-2">Estado DIAN</th>
              <th className="px-3 py-2">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={7} className="px-3 py-4 text-center text-gray-500">Cargando…</td></tr>}
            {!loading && facturas.length === 0 && (
              <tr><td colSpan={7} className="px-3 py-4 text-center text-gray-500">Sin facturas</td></tr>
            )}
            {facturas.map((f) => (
              <tr key={f.id} className="border-t">
                <td className="px-3 py-2 font-medium">{f.consecutivo}</td>
                <td className="px-3 py-2">{f.fechaExpedicion ? new Date(f.fechaExpedicion).toLocaleString('es-CO') : '-'}</td>
                <td className="px-3 py-2">{f.cliente}<div className="text-xs text-gray-500">{f.documento}</div></td>
                <td className="px-3 py-2">{f.origenId}</td>
                <td className="px-3 py-2 text-right">{formatoCOP(f.total)}</td>
                <td className="px-3 py-2">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${BADGE[f.estado] || 'bg-gray-100'}`}>
                    {f.estado === 'APROBADA' ? 'APROBADA (sin verificación)' : f.estado}
                  </span>
                  {!f.firmado && <div className="text-[10px] text-gray-400">XML sin firma</div>}
                </td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-1">
                    {(can('invoices.pdf') || can('invoices.read')) && <button className={btn} onClick={() => descargar(f, 'pdf')}>PDF</button>}
                    {can('invoices.xml') && <button className={btn} onClick={() => descargar(f, 'xml')}>XML</button>}
                    {(can('invoices.resend') || can('invoices.update')) && f.estado !== 'APROBADA' && (
                      <button className={btn} onClick={() => reenviar(f)}>Reintentar envío</button>
                    )}
                    {can('invoices.email') && <button className={btn} onClick={() => enviarCorreo(f)}>Correo</button>}
                    <button className={btn} onClick={() => verLogs(f)}>Bitácora</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>}

      {vista === 'pendientes' && <div className="bg-white rounded shadow-sm overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-left text-gray-600"><tr><th className="px-3 py-2">Origen</th><th className="px-3 py-2">Cliente</th><th className="px-3 py-2">Total</th><th className="px-3 py-2">Estado</th><th className="px-3 py-2">Acción</th></tr></thead>
          <tbody>
            {pendientes.length === 0 && <tr><td colSpan={5} className="px-3 py-5 text-center text-gray-500">No hay operaciones pendientes de FE.</td></tr>}
            {pendientes.map((item) => <tr key={`${item.tipoOrigen}-${item.origenId}`} className="border-t">
              <td className="px-3 py-2"><div className="font-medium">{item.origenId}</div><div className="text-xs text-gray-500">{item.tipoOrigen}</div></td>
              <td className="px-3 py-2">{item.cliente}<div className="text-xs text-gray-500">{item.documento}</div></td>
              <td className="px-3 py-2">{formatoCOP(item.total)}</td>
              <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded-full text-xs ${item.estado === 'ERROR_DIAN' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-800'}`}>{item.estado}</span><div className="text-xs text-gray-500 max-w-xs">{item.mensaje || ''}</div></td>
              <td className="px-3 py-2"><button className={btn} onClick={() => abrirReintento(item)}>Corregir y reintentar</button></td>
            </tr>)}
          </tbody>
        </table>
      </div>}

      {pendienteDialog && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50">
        <form onSubmit={reintentarPendiente} className="w-full max-w-lg rounded-lg bg-white p-5 shadow-xl space-y-3">
          <h3 className="font-semibold">Reintentar {pendienteDialog.origenId}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {['nombre','apellido','documento','telefono','email','direccion'].map((field) => <label key={field} className="text-xs text-gray-600 capitalize">{field === 'documento' ? 'NIT / documento' : field}<input value={pendienteDialog[field] || ''} onChange={(e) => setPendienteDialog((d) => ({ ...d, [field]: e.target.value }))} className="mt-1 block w-full border rounded px-2 py-2 text-sm" /></label>)}
          </div>
          {pendienteDialog.error && <p role="alert" className="text-sm text-red-600">{pendienteDialog.error}</p>}
          <div className="flex justify-end gap-2"><button type="button" className={btn} onClick={() => setPendienteDialog(null)}>Cancelar</button><button type="submit" disabled={pendienteDialog.sending} className="text-sm px-3 py-2 rounded bg-blue-600 text-white">{pendienteDialog.sending ? 'Reintentando...' : 'Reintentar FE'}</button></div>
        </form>
      </div>}

      {logs && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={() => setLogs(null)}>
          <div className="bg-white rounded shadow-lg w-full max-w-2xl max-h-[80vh] overflow-auto p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between mb-2">
              <h3 className="font-semibold">Bitácora DIAN — {logs.factura.consecutivo}</h3>
              <button onClick={() => setLogs(null)}>✕</button>
            </div>
            {logs.items.length === 0 && <p className="text-sm text-gray-500">Sin intentos de transmisión.</p>}
            {logs.items.map((l) => (
              <div key={l.id} className="border-t py-2 text-sm">
                <div className="font-medium">
                  Intento {l.intento} — {l.resultado} <span className="text-gray-500 font-normal">{new Date(l.fecha).toLocaleString('es-CO')}</span>
                </div>
                <pre className="whitespace-pre-wrap text-xs text-gray-600 max-h-32 overflow-auto">{l.respuesta}</pre>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default FacturasModule;
