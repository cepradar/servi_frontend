import React from 'react';
import EnvasesFacturacionPanel from './EnvasesFacturacionPanel';

export default function FacturacionConfigPanel() {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-semibold text-gray-800">Configuración de facturación DIAN</h3>
        <p className="text-xs text-gray-400">
          Administra resoluciones, prefijos y rangos autorizados. Cada sede debe seleccionar su envase explícitamente.
        </p>
      </div>
      <EnvasesFacturacionPanel />
    </div>
  );
}
