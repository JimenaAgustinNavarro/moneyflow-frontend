import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchFromApi } from '../api-client';
import { budgetsApi } from '../budgets-api';
import type {
  BudgetMutationResponse,
  BudgetView,
  CopyBudgetsResponse,
  DeleteBudgetResponse,
  ListBudgetsResponse,
} from '@/types/budgets';

vi.mock('../api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api-client')>();
  return {
    ...actual,
    fetchFromApi: vi.fn(),
  };
});

const mockedFetchFromApi = vi.mocked(fetchFromApi);

const SAMPLE_BUDGET: BudgetView = {
  id: '66666666-6666-4666-8666-666666666666',
  categoryId: '33333333-3333-4333-8333-333333333333',
  categoryName: 'Alimentación',
  categoryColor: '#10B981',
  categoryIcon: 'utensils',
  categoryIsArchived: false,
  currency: 'PEN',
  yearMonth: '2026-03',
  amount: '500.00',
  alertThresholdPercent: 80,
  spentAmount: '400.00',
  remainingAmount: '100.00',
  exceededAmount: '0.00',
  usagePercent: '80.00',
  alertStatus: 'WARNING',
  createdAt: '2026-03-01T10:00:00.000Z',
  updatedAt: '2026-03-01T10:00:00.000Z',
};

describe('budgetsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lista presupuestos con query params yearMonth y currency', async () => {
    const responsePayload: ListBudgetsResponse = {
      yearMonth: '2026-03',
      budgets: [SAMPLE_BUDGET],
      totalsByCurrency: [
        {
          currency: 'PEN',
          totalBudgeted: '500.00',
          totalSpent: '400.00',
          totalRemaining: '100.00',
          totalExceeded: '0.00',
          usagePercent: '80.00',
          budgetCount: 1,
          warningCount: 1,
          exceededCount: 0,
        },
      ],
    };

    mockedFetchFromApi.mockResolvedValueOnce(responsePayload);

    const result = await budgetsApi.list({ yearMonth: '2026-03', currency: 'PEN' });

    expect(mockedFetchFromApi).toHaveBeenCalledWith(
      '/api/v1/budgets?yearMonth=2026-03&currency=PEN',
    );
    expect(result).toEqual(responsePayload);
  });

  it('crea presupuesto con POST /api/v1/budgets y retorna BudgetView', async () => {
    const mutationResponse: BudgetMutationResponse = {
      budget: SAMPLE_BUDGET,
    };
    mockedFetchFromApi.mockResolvedValueOnce(mutationResponse);

    const result = await budgetsApi.create({
      categoryId: '33333333-3333-4333-8333-333333333333',
      currency: 'PEN',
      yearMonth: '2026-03',
      amount: '500.00',
      alertThresholdPercent: 80,
    });

    expect(mockedFetchFromApi).toHaveBeenCalledWith('/api/v1/budgets', {
      method: 'POST',
      body: JSON.stringify({
        categoryId: '33333333-3333-4333-8333-333333333333',
        currency: 'PEN',
        yearMonth: '2026-03',
        amount: '500.00',
        alertThresholdPercent: 80,
      }),
    });
    expect(result).toEqual(mutationResponse);
  });

  it('copia presupuestos del mes anterior con POST /api/v1/budgets/copy-from-previous', async () => {
    const copyResponse: CopyBudgetsResponse = {
      sourceYearMonth: '2026-02',
      targetYearMonth: '2026-03',
      createdCount: 1,
      skippedExistingCount: 1,
      skippedInactiveCategoryCount: 0,
      createdBudgets: [SAMPLE_BUDGET],
    };
    mockedFetchFromApi.mockResolvedValueOnce(copyResponse);

    const result = await budgetsApi.copyFromPrevious({ targetYearMonth: '2026-03' });

    expect(mockedFetchFromApi).toHaveBeenCalledWith('/api/v1/budgets/copy-from-previous', {
      method: 'POST',
      body: JSON.stringify({ targetYearMonth: '2026-03' }),
    });
    expect(result).toEqual(copyResponse);
  });

  it('actualiza presupuesto con PATCH /api/v1/budgets/:id codificando el id', async () => {
    const updatedBudget: BudgetView = {
      ...SAMPLE_BUDGET,
      amount: '650.00',
      remainingAmount: '250.00',
      usagePercent: '61.54',
      alertStatus: 'OK',
    };
    mockedFetchFromApi.mockResolvedValueOnce({ budget: updatedBudget });

    const result = await budgetsApi.update('66666666-6666-4666-8666-666666666666', {
      amount: '650.00',
    });

    expect(mockedFetchFromApi).toHaveBeenCalledWith(
      '/api/v1/budgets/66666666-6666-4666-8666-666666666666',
      {
        method: 'PATCH',
        body: JSON.stringify({ amount: '650.00' }),
      },
    );
    expect(result.budget.amount).toBe('650.00');
  });

  it('elimina presupuesto con DELETE /api/v1/budgets/:id', async () => {
    const deleteResponse: DeleteBudgetResponse = {
      deleted: true,
      id: '66666666-6666-4666-8666-666666666666',
    };
    mockedFetchFromApi.mockResolvedValueOnce(deleteResponse);

    const result = await budgetsApi.delete('66666666-6666-4666-8666-666666666666');

    expect(mockedFetchFromApi).toHaveBeenCalledWith(
      '/api/v1/budgets/66666666-6666-4666-8666-666666666666',
      { method: 'DELETE' },
    );
    expect(result).toEqual(deleteResponse);
  });
});
