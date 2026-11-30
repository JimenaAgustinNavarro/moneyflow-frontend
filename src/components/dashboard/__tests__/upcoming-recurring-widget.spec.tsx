// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UpcomingRecurringWidget } from '@/components/dashboard/upcoming-recurring-widget';
import { ApiError } from '@/lib/api-client';
import { recurringApi } from '@/lib/recurring-api';
import type { ListRecurringOccurrencesResponse, RecurringOccurrenceView } from '@/types/recurring';

vi.mock('@/lib/recurring-api', () => ({
  recurringApi: {
    listOccurrences: vi.fn(),
  },
}));

const mockedListOccurrences = vi.mocked(recurringApi.listOccurrences);

function makeOcc(id: string, ruleName: string, scheduledDate: string, isOverdue = false): RecurringOccurrenceView {
  return {
    id,
    ruleId: `rule-${id}`,
    ruleName,
    kind: 'EXPENSE',
    currency: 'PEN',
    frequency: 'MONTHLY',
    categoryId: 'cat-1',
    defaultFundId: null,
    ruleIsActive: true,
    ruleIsArchived: false,
    scheduledDate,
    expectedAmount: '100.00',
    status: 'PENDING',
    isOverdue,
    paidTransactionId: null,
    paidAmount: null,
    paidAt: null,
    skippedAt: null,
    lastVoidedTransactionId: null,
    lastVoidedAt: null,
    createdAt: '2026-11-01T05:00:00.000Z',
    updatedAt: '2026-11-01T05:00:00.000Z',
  };
}

describe('UpcomingRecurringWidget', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-11-29T02:30:00.000Z')); // 2026-11-28 21:30 Lima
    mockedListOccurrences.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('muestra máx. 5 compromisos ordenados cronológicamente con HOY en Lima y totales PEN/USD', async () => {
    const response: ListRecurringOccurrencesResponse = {
      horizonStart: '2026-11-28',
      horizonEnd: '2027-01-27',
      occurrences: [
        makeOcc('6', 'Sexto', '2026-12-10'),
        makeOcc('2', 'Hoy mismo', '2026-11-28'),
        makeOcc('1', 'Vencido', '2026-11-25', true),
        makeOcc('3', 'Tercero', '2026-12-01'),
        makeOcc('4', 'Cuarto', '2026-12-03'),
        makeOcc('5', 'Quinto', '2026-12-05'),
      ],
      totalsByCurrency: [
        {
          currency: 'PEN',
          pendingIncome: '0.00',
          pendingExpense: '600.00',
          paidIncome: '0.00',
          paidExpense: '0.00',
          pendingCount: 6,
          overdueCount: 1,
        },
        {
          currency: 'USD',
          pendingIncome: '100.00',
          pendingExpense: '25.00',
          paidIncome: '0.00',
          paidExpense: '0.00',
          pendingCount: 1,
          overdueCount: 0,
        },
      ],
    };
    mockedListOccurrences.mockResolvedValueOnce(response);

    render(<UpcomingRecurringWidget />);

    expect(await screen.findByText('Hoy mismo')).toBeInTheDocument();
    expect(screen.getByText(/28\/11\/2026 · HOY/)).toBeInTheDocument();
    expect(screen.getByText('Vencido')).toBeInTheDocument();
    expect(screen.getByText('PEN:')).toBeInTheDocument();
    expect(screen.getByText('USD:')).toBeInTheDocument();
    expect(screen.queryByText('Sexto')).not.toBeInTheDocument();
  });

  it('muestra empty state con CTA a /recurring y permite reintentar ante error aislado', async () => {
    mockedListOccurrences
      .mockRejectedValueOnce(new ApiError(500, 'Error', 'Fallo temporal'))
      .mockResolvedValueOnce({
        horizonStart: '2026-11-28',
        horizonEnd: '2027-01-27',
        occurrences: [],
        totalsByCurrency: [],
      });

    render(<UpcomingRecurringWidget />);

    const retryBtn = await screen.findByRole('button', { name: /Reintentar/i });
    expect(retryBtn).toBeInTheDocument();
    fireEvent.click(retryBtn);

    await waitFor(() =>
      expect(screen.getByText(/No tienes obligaciones recurrentes pendientes/i)).toBeInTheDocument(),
    );
    expect(screen.getByRole('link', { name: /Configurar reglas recurrentes/i })).toHaveAttribute(
      'href',
      '/recurring',
    );
  });
});
