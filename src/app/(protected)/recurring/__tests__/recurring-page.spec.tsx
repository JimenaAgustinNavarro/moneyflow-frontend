// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RecurringPage from '@/app/(protected)/recurring/page';
import { ApiError } from '@/lib/api-client';
import { categoriesApi } from '@/lib/categories-api';
import { fundsApi } from '@/lib/funds-api';
import { recurringApi } from '@/lib/recurring-api';
import type {
  ListRecurringOccurrencesResponse,
  ListRecurringRulesResponse,
  RecurringOccurrenceView,
  RecurringRuleView,
} from '@/types/recurring';

vi.mock('@/lib/recurring-api', () => ({
  recurringApi: {
    listOccurrences: vi.fn(),
    listRules: vi.fn(),
    skipOccurrence: vi.fn(),
    unskipOccurrence: vi.fn(),
    pauseRule: vi.fn(),
    resumeRule: vi.fn(),
    archiveRule: vi.fn(),
  },
}));

vi.mock('@/lib/categories-api', () => ({
  categoriesApi: { list: vi.fn() },
}));

vi.mock('@/lib/funds-api', () => ({
  fundsApi: { list: vi.fn() },
}));

const mockedListOccurrences = vi.mocked(recurringApi.listOccurrences);
const mockedListRules = vi.mocked(recurringApi.listRules);
const mockedSkip = vi.mocked(recurringApi.skipOccurrence);
const mockedUnskip = vi.mocked(recurringApi.unskipOccurrence);
const mockedPauseRule = vi.mocked(recurringApi.pauseRule);
const mockedCategoriesList = vi.mocked(categoriesApi.list);
const mockedFundsList = vi.mocked(fundsApi.list);

const OCC_OVERDUE: RecurringOccurrenceView = {
  id: 'occ-1',
  ruleId: 'rule-1',
  ruleName: 'Alquiler',
  kind: 'EXPENSE',
  currency: 'PEN',
  frequency: 'MONTHLY',
  categoryId: 'cat-1',
  defaultFundId: 'fund-1',
  ruleIsActive: true,
  ruleIsArchived: false,
  scheduledDate: '2026-11-20',
  expectedAmount: '1500.00',
  status: 'PENDING',
  isOverdue: true,
  paidTransactionId: null,
  paidAmount: null,
  paidAt: null,
  skippedAt: null,
  lastVoidedTransactionId: 'tx-void-1',
  lastVoidedAt: '2026-11-25T15:00:00.000Z',
  createdAt: '2026-11-01T05:00:00.000Z',
  updatedAt: '2026-11-01T05:00:00.000Z',
};

const OCC_PAID: RecurringOccurrenceView = {
  ...OCC_OVERDUE,
  id: 'occ-2',
  ruleName: 'Netflix',
  currency: 'USD',
  scheduledDate: '2026-11-28',
  expectedAmount: '15.00',
  status: 'PAID',
  isOverdue: false,
  paidTransactionId: 'tx-paid-2',
  paidAmount: '15.00',
  paidAt: '2026-11-28T16:00:00.000Z',
  lastVoidedTransactionId: null,
  lastVoidedAt: null,
};

const OCC_SKIPPED: RecurringOccurrenceView = {
  ...OCC_OVERDUE,
  id: 'occ-3',
  ruleName: 'Gimnasio',
  scheduledDate: '2026-11-29',
  expectedAmount: '120.00',
  status: 'SKIPPED',
  isOverdue: false,
  skippedAt: '2026-11-28T16:00:00.000Z',
  lastVoidedTransactionId: null,
  lastVoidedAt: null,
};

const SAMPLE_RULE: RecurringRuleView = {
  id: 'rule-1',
  name: 'Alquiler',
  kind: 'EXPENSE',
  amount: '1500.00',
  currency: 'PEN',
  frequency: 'MONTHLY',
  startDate: '2026-11-01',
  endDate: null,
  anchorDay: 1,
  categoryId: 'cat-1',
  defaultFundId: 'fund-1',
  notes: null,
  isActive: true,
  isArchived: false,
  createdAt: '2026-11-01T05:00:00.000Z',
  updatedAt: '2026-11-01T05:00:00.000Z',
};

const OCC_RESPONSE: ListRecurringOccurrencesResponse = {
  horizonStart: '2026-11-28',
  horizonEnd: '2027-01-27',
  occurrences: [OCC_OVERDUE, OCC_PAID, OCC_SKIPPED],
  totalsByCurrency: [
    {
      currency: 'PEN',
      pendingIncome: '0.00',
      pendingExpense: '1500.00',
      paidIncome: '0.00',
      paidExpense: '0.00',
      pendingCount: 1,
      overdueCount: 1,
    },
    {
      currency: 'USD',
      pendingIncome: '0.00',
      pendingExpense: '0.00',
      paidIncome: '0.00',
      paidExpense: '15.00',
      pendingCount: 0,
      overdueCount: 0,
    },
  ],
};

const RULES_RESPONSE: ListRecurringRulesResponse = {
  rules: [SAMPLE_RULE],
};

describe('RecurringPage (/recurring)', () => {
  beforeEach(() => {
    mockedListOccurrences.mockResolvedValue(OCC_RESPONSE);
    mockedListRules.mockResolvedValue(RULES_RESPONSE);
    mockedCategoriesList.mockResolvedValue({
      categories: [
        {
          id: 'cat-1',
          userId: 'user-1',
          name: 'Vivienda',
          kind: 'EXPENSE',
          color: null,
          icon: null,
          isSystem: false,
          isArchived: false,
          createdAt: '',
          updatedAt: '',
        },
      ],
    });
    mockedFundsList.mockResolvedValue({
      funds: [],
      totalsByCurrency: [],
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('muestra KPIs PEN/USD, filtra por chip, enlaza Ver movimiento y Previamente anulado', async () => {
    render(<RecurringPage />);

    expect(await screen.findByText('Alquiler')).toBeInTheDocument();
    expect(screen.getByText('Netflix')).toBeInTheDocument();
    expect(screen.getByText('Pendiente por pagar / cobrar')).toBeInTheDocument();
    expect(screen.getByText('Ejecutado en el horizonte')).toBeInTheDocument();
    expect(screen.getByText('Vencidas sin pagar')).toBeInTheDocument();
    expect(screen.getAllByText('PEN').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('USD').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('link', { name: /Ver movimiento/i })).toHaveAttribute(
      'href',
      '/transactions/tx-paid-2',
    );
    expect(screen.getByRole('link', { name: /Previamente anulado/i })).toHaveAttribute(
      'href',
      '/transactions/tx-void-1',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Vencidas (1)' }));
    expect(screen.getByText('Alquiler')).toBeInTheDocument();
    expect(screen.queryByText('Netflix')).not.toBeInTheDocument();
  });

  it('ejecuta skip/unskip y sincroniza tras 409; y permite pausar en tab Mis reglas', async () => {
    mockedSkip.mockRejectedValueOnce(new ApiError(409, 'Conflict', 'Ya procesada'));
    mockedUnskip.mockResolvedValueOnce({ occurrence: { ...OCC_SKIPPED, status: 'PENDING' } });
    mockedPauseRule.mockResolvedValueOnce({ rule: { ...SAMPLE_RULE, isActive: false } });

    render(<RecurringPage />);
    expect(await screen.findByText('Alquiler')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Omitir/i }));
    await waitFor(() => expect(mockedSkip).toHaveBeenCalledWith('occ-1'));
    expect(await screen.findByText(/Ya procesada/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Restaurar/i }));
    await waitFor(() => expect(mockedUnskip).toHaveBeenCalledWith('occ-3'));

    fireEvent.click(screen.getByRole('tab', { name: /Mis reglas recurrentes/i }));
    fireEvent.click(screen.getByRole('button', { name: /Pausar/i }));
    await waitFor(() => expect(mockedPauseRule).toHaveBeenCalledWith('rule-1'));
  });

  it('solicita categorías y fondos con includeArchived: true y oculta acciones mutantes en ocurrencias de regla archivada', async () => {
    const occArchivedRule: RecurringOccurrenceView = {
      ...OCC_OVERDUE,
      id: 'occ-arch-rule',
      ruleName: 'Seguro cancelado',
      ruleIsArchived: true,
      status: 'PENDING',
    };
    const occArchivedSkipped: RecurringOccurrenceView = {
      ...OCC_SKIPPED,
      id: 'occ-arch-skipped',
      ruleName: 'Membresía antigua',
      ruleIsArchived: true,
      status: 'SKIPPED',
    };

    mockedListOccurrences.mockResolvedValueOnce({
      ...OCC_RESPONSE,
      occurrences: [occArchivedRule, occArchivedSkipped],
    });

    render(<RecurringPage />);
    expect(await screen.findByText('Seguro cancelado')).toBeInTheDocument();

    expect(mockedCategoriesList).toHaveBeenCalledWith({ includeArchived: true });
    expect(mockedFundsList).toHaveBeenCalledWith({ includeArchived: true });

    expect(screen.getAllByText('Regla archivada')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /Pagar ahora/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Omitir/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Restaurar/i })).not.toBeInTheDocument();
  });

  it('alternar Incluir archivadas solo refresca listRules sin recargar ocurrencias, categorías ni fondos', async () => {
    render(<RecurringPage />);
    expect(await screen.findByText('Alquiler')).toBeInTheDocument();

    expect(mockedListOccurrences).toHaveBeenCalledTimes(1);
    expect(mockedListRules).toHaveBeenCalledTimes(1);
    expect(mockedCategoriesList).toHaveBeenCalledTimes(1);
    expect(mockedFundsList).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('tab', { name: /Mis reglas recurrentes/i }));
    fireEvent.click(screen.getByLabelText(/Incluir archivadas/i));

    await waitFor(() => expect(mockedListRules).toHaveBeenCalledTimes(2));
    expect(mockedListRules).toHaveBeenLastCalledWith({
      includeArchived: true,
      currency: undefined,
      kind: undefined,
    });
    expect(mockedListOccurrences).toHaveBeenCalledTimes(1);
    expect(mockedCategoriesList).toHaveBeenCalledTimes(1);
    expect(mockedFundsList).toHaveBeenCalledTimes(1);
  });
});
