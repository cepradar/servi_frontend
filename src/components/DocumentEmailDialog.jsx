import { useState } from 'react';

export default function DocumentEmailDialog({ title, initialEmail, error, sending, onClose, onSend }) {
  const [email, setEmail] = useState(initialEmail || '');
  const [validationError, setValidationError] = useState('');
  const configuredEmail = String(initialEmail || '').trim();
  const configuredEmailIsInvalid = configuredEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuredEmail);

  const handleSubmit = (event) => {
    event.preventDefault();
    const destination = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destination)) {
      setValidationError('Introduce un correo válido.');
      return;
    }
    setValidationError('');
    onSend(destination);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-gray-900/50 p-4">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="document-email-title"
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-lg bg-white shadow-xl"
      >
        <div className="border-b border-gray-200 px-5 py-4">
          <h2 id="document-email-title" className="text-lg font-semibold text-gray-900">{title}</h2>
        </div>
        <div className="p-5">
          <label htmlFor="document-email-address" className="mb-1 block text-sm font-medium text-gray-700">
            Correo de destino
          </label>
          <input
            id="document-email-address"
            type="email"
            autoFocus
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-10 w-full rounded border border-gray-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          {!configuredEmail && (
            <p role="status" className="mt-2 text-sm text-amber-700">
              El cliente no tiene correo registrado. Puedes indicar uno para este envío o cancelar.
            </p>
          )}
          {configuredEmailIsInvalid && (
            <p role="status" className="mt-2 text-sm text-amber-700">
              El correo registrado no parece válido. Corrígelo o reemplázalo para este envío.
            </p>
          )}
          {(validationError || error) && <p role="alert" className="mt-2 text-sm text-red-600">{validationError || error}</p>}
        </div>
        <div className="flex justify-end gap-3 border-t border-gray-200 px-5 py-4">
          <button type="button" disabled={sending} onClick={onClose} className="rounded px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50">
            Cancelar
          </button>
          <button type="submit" disabled={sending} className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50">
            {sending ? 'Enviando...' : 'Enviar'}
          </button>
        </div>
      </form>
    </div>
  );
}