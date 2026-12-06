import api from './axiosConfig';

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

function validatePhone(phoneNumber) {
  const normalized = String(phoneNumber || '').replace(/\D/g, '');
  if (!/^3\d{9}$/.test(normalized)) {
    throw new Error('Ingresa el celular Nequi de 10 dígitos.');
  }
  return normalized;
}

async function confirmarNequi(origen, reference, phoneNumber, onStatus) {
  const phone = validatePhone(phoneNumber);
  const idempotencyKey = crypto.randomUUID();
  const endpoint = `/api/pagos/nequi/operativas/${origen}/${encodeURIComponent(reference)}`;
  let payment = (await api.post(endpoint, { phoneNumber: phone, idempotencyKey })).data;

  onStatus?.(payment.status);
  for (let attempt = 0; attempt < 24; attempt += 1) {
    if (payment.status === 'APPROVED') return payment;
    if (['REJECTED', 'EXPIRED', 'CANCELLED', 'FAILED'].includes(payment.status)) {
      throw new Error(`Nequi no confirmó el pago (${payment.status}).`);
    }
    if (payment.status === 'UNCERTAIN') {
      throw new Error('El estado de Nequi requiere verificación. No se continuó la operación.');
    }
    await delay(2500);
    payment = (await api.get(endpoint)).data;
    onStatus?.(payment.status);
  }

  throw new Error('El pago Nequi sigue pendiente. No se continuó la operación.');
}

export async function confirmarNequiOperativo(saleId, phoneNumber, onStatus) {
  return confirmarNequi('ventas', saleId, phoneNumber, onStatus);
}

export async function confirmarNequiOrden(orderId, phoneNumber, onStatus) {
  return confirmarNequi('ordenes', orderId, phoneNumber, onStatus);
}
