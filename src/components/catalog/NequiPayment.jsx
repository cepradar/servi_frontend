import React, { useCallback, useEffect, useRef, useState } from 'react';
import axiosClient from '../../api/axiosClient';

const PHONE_PATTERN = /^3\d{9}$/;
const POLL_INTERVAL_MS = 5000;
const MAX_POLLS = 60;

const MESSAGES = {
  CREATING: 'Enviando la solicitud de pago a Nequi...',
  PENDING: 'Te enviamos una notificación a tu app Nequi. Apruébala para completar el pago.',
  UNCERTAIN: 'Estamos verificando el estado de tu pago con Nequi. No vuelvas a pagar todavía.',
  APPROVED: 'Pago aprobado. ¡Gracias por tu compra!',
  REJECTED: 'El pago fue rechazado en Nequi.',
  EXPIRED: 'La solicitud de pago expiró sin ser aprobada.',
  CANCELLED: 'El pago fue cancelado.',
  FAILED: 'No fue posible crear la solicitud de pago.',
};

const FINAL_STATES = ['APPROVED', 'REJECTED', 'EXPIRED', 'CANCELLED', 'FAILED'];

function newKey() {
  if (!globalThis.crypto?.randomUUID) {
    throw new Error('Este navegador no permite generar una clave segura para el pago.');
  }
  return globalThis.crypto.randomUUID();
}

export default function NequiPayment({ saleReference }) {
  const [phone, setPhone] = useState('');
  const [payment, setPayment] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pollsExhausted, setPollsExhausted] = useState(false);
  const attemptKey = useRef(null);
  const pollCount = useRef(0);

  const state = payment?.status;
  const polling = Boolean(state) && !FINAL_STATES.includes(state) && !pollsExhausted;

  const check = useCallback(async () => {
    try {
      const { data } = await axiosClient.get(`/api/pagos/nequi/ventas/${encodeURIComponent(saleReference)}`);
      setPayment(data);
      setError('');
    } catch (requestError) {
      if (requestError.response?.status !== 404) {
        setError('No pudimos consultar el estado del pago. Intentaremos de nuevo.');
      }
    }
  }, [saleReference]);

  useEffect(() => {
    if (!polling) return undefined;
    pollCount.current = 0;
    const timer = setInterval(() => {
      pollCount.current += 1;
      if (pollCount.current > MAX_POLLS) {
        setPollsExhausted(true);
        return;
      }
      check();
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [polling, check]);

  const pay = async () => {
    if (busy || !PHONE_PATTERN.test(phone)) return;
    setBusy(true);
    setError('');
    setPollsExhausted(false);
    try {
      attemptKey.current = attemptKey.current || newKey();
      const { data } = await axiosClient.post(`/api/pagos/nequi/ventas/${encodeURIComponent(saleReference)}`, {
        phoneNumber: phone,
        idempotencyKey: attemptKey.current,
      });
      setPayment(data);
      if (FINAL_STATES.includes(data.status)) attemptKey.current = null;
    } catch (requestError) {
      setError(requestError.response?.status === 503
        ? 'El pago con Nequi no está disponible por ahora. Tu compra quedó registrada y pendiente de pago.'
        : requestError.response?.data?.message || 'No se pudo iniciar el pago. Inténtalo nuevamente.');
    } finally {
      setBusy(false);
    }
  };

  const retry = () => {
    attemptKey.current = null;
    setPayment(null);
    setPollsExhausted(false);
  };

  const showForm = !payment;

  return (
    <section aria-label="Pago con Nequi" className="mt-6 rounded-2xl border border-slate-200 p-4">
      <h2 className="text-lg font-semibold text-slate-900">Pagar con Nequi</h2>
      {showForm && (
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex-1 text-sm text-slate-700">
            Celular registrado en Nequi
            <input
              value={phone}
              onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))}
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="3001234567"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          <button
            type="button"
            onClick={pay}
            disabled={busy || !PHONE_PATTERN.test(phone)}
            className="rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy ? 'Enviando...' : 'Pagar con Nequi'}
          </button>
        </div>
      )}
      {state && (
        <p role="status" className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-800">
          {MESSAGES[state] || 'Estado de pago desconocido. Consulta nuevamente en unos minutos.'}
        </p>
      )}
      {pollsExhausted && (
        <p className="mt-3 text-sm text-slate-700">
          Dejamos de consultar automáticamente.{' '}
          <button type="button" onClick={() => { setPollsExhausted(false); check(); }} className="font-semibold underline">
            Consultar ahora
          </button>
        </p>
      )}
      {payment?.canRetry && (
        <button type="button" onClick={retry} className="mt-3 rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold">
          Intentar de nuevo
        </button>
      )}
      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </section>
  );
}
