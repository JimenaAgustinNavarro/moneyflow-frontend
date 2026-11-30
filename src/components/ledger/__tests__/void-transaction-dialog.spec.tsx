// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VoidTransactionDialog } from '@/components/ledger/void-transaction-dialog';
import { ledgerApi } from '@/lib/ledger-api';
import type { FundView } from '@/types/funds';
import type { TransactionDetailView, VoidTransactionResponse } from '@/types/ledger';

vi.mock('@/lib/ledger-api', () => ({
  ledgerApi: {
    voidTransaction: vi.fn(),
  },
}));

const mockedVoidTransaction = vi.mocked(ledgerApi.voidTransaction);

const FUND: FundView = {
  id: 'fund-1',
  name: 'BCP Soles',
  type: 'BANK',
  currency: 'PEN',
  balance: '1000.00',
  color: null,
  icon: null,
  allowNegativeBalance: false,
  isArchived: false,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};

const TRANSACTION: TransactionDetailView = {
  id: 'tx-1',
  type: 'EXPENSE',
  status: 'POSTED',
  amount: '150.00',
  currency: 'PEN',
  occurredOn: '2026-11-28',
  recordedAt: '2026-11-28T15:00:00.000Z',
  description: 'Alquiler',
  notes: null,
  categoryId: 'cat-1',
  relatedTransactionId: null,
  idempotencyKey: 'idem-1',
  createdAt: '2026-11-28T15:00:00.000Z',
  updatedAt: '2026-11-28T15:00:00.000Z',
  entries: [
    {
      id: 'entry-1',
      fundId: 'fund-1',
      signedAmount: '-150.00',
      currency: 'PEN',
      occurredOn: '2026-11-28',
      createdAt: '2026-11-28T15:00:00.000Z',
    },
  ],
  splits: [],
};

describe('VoidTransactionDialog (reversión de ocurrencia recurrente)', () => {
  beforeEach(() => {
    mockedVoidTransaction.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it('muestra el banner de reversión con enlace a /recurring cuando revertedRecurringOccurrenceId está presente', async () => {
    const response: VoidTransactionResponse = {
      voidTransaction: { ...TRANSACTION, id: 'tx-void-1' },
      originalTransactionId: 'tx-1',
      originalStatus: 'VOIDED',
      affectedFundBalances: [{ fundId: 'fund-1', balanceAfter: '1000.00' }],
      revertedRecurringOccurrenceId: 'occ-1',
    };
    mockedVoidTransaction.mockResolvedValueOnce(response);

    render(
      <VoidTransactionDialog
        open
        onOpenChange={vi.fn()}
        transaction={TRANSACTION}
        fundsById={new Map([[FUND.id, FUND]])}
        onSuccess={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Motivo \(opcional\)/i), {
      target: { value: 'Error de monto' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirmar anulación/i }));

    await waitFor(() => expect(mockedVoidTransaction).toHaveBeenCalledTimes(1));
    expect(
      await screen.findByText(/La ocurrencia recurrente vinculada volvió a estado pendiente/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ir a Recurrentes/i })).toHaveAttribute(
      'href',
      '/recurring',
    );
  });

  it('no muestra el banner de reversión cuando revertedRecurringOccurrenceId es null', async () => {
    const response: VoidTransactionResponse = {
      voidTransaction: { ...TRANSACTION, id: 'tx-void-2' },
      originalTransactionId: 'tx-1',
      originalStatus: 'VOIDED',
      affectedFundBalances: [{ fundId: 'fund-1', balanceAfter: '1000.00' }],
      revertedRecurringOccurrenceId: null,
    };
    mockedVoidTransaction.mockResolvedValueOnce(response);

    render(
      <VoidTransactionDialog
        open
        onOpenChange={vi.fn()}
        transaction={TRANSACTION}
        fundsById={new Map([[FUND.id, FUND]])}
        onSuccess={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Motivo \(opcional\)/i), {
      target: { value: 'Duplicado' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirmar anulación/i }));

    await waitFor(() => expect(mockedVoidTransaction).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/Movimiento anulado correctamente/i)).toBeInTheDocument();
    expect(
      screen.queryByText(/La ocurrencia recurrente vinculada volvió a estado pendiente/i),
    ).not.toBeInTheDocument();
  });
});
