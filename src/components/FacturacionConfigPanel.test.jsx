import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import FacturacionConfigPanel from './FacturacionConfigPanel';

vi.mock('./EnvasesFacturacionPanel', () => ({
  default: () => <div data-testid="envases-panel">Envases DIAN</div>,
}));

describe('FacturacionConfigPanel', () => {
  it('usa únicamente envases DIAN como fuente de numeración', () => {
    render(<FacturacionConfigPanel />);

    expect(screen.getByRole('heading', { name: 'Configuración de facturación DIAN' })).toBeInTheDocument();
    expect(screen.getByTestId('envases-panel')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Prefijo de factura/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Consecutivo actual/)).not.toBeInTheDocument();
  });
});
