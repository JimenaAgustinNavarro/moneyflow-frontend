import { describe, expect, it } from 'vitest';
import {
  clampUsagePercentToBarWidth,
  formatCopyBudgetsFeedback,
  selectDashboardBudgetAlerts,
  sortBudgetTotalsByCurrency,
} from '../budgets-helpers';
import {
  buildCreateBudgetPayload,
  buildUpdateBudgetPayload,
  createBudgetSchema,
  createUpdateBudgetSchema,
} from '../budgets-schemas';
import type { BudgetCurrencyTotalsView, BudgetView } from '@/types/budgets';

function makeBudget(overrides: Partial<BudgetView> = {}): BudgetView {
  return {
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
    ...overrides,
  };
}

describe('budgets-helpers y schemas', () => {
  it('ordena totalsByCurrency poniendo PEN antes que USD', () => {
    const totals: BudgetCurrencyTotalsView[] = [
      {
        currency: 'USD',
        totalBudgeted: '200.00',
        totalSpent: '100.00',
        totalRemaining: '100.00',
        totalExceeded: '0.00',
        usagePercent: '50.00',
        budgetCount: 1,
        warningCount: 0,
        exceededCount: 0,
      },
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
    ];

    const sorted = sortBudgetTotalsByCurrency(totals);
    expect(sorted.map((item) => item.currency)).toEqual(['PEN', 'USD']);
  });

  it('limita el ancho visual de la barra al 100% cuando usagePercent es 125.00%', () => {
    expect(clampUsagePercentToBarWidth('125.00')).toBe(100);
    expect(clampUsagePercentToBarWidth('100.00')).toBe(100);
    expect(clampUsagePercentToBarWidth('80.00')).toBe(80);
    expect(clampUsagePercentToBarWidth('79.99')).toBe(79.99);
    expect(clampUsagePercentToBarWidth('-5.00')).toBe(0);
    expect(clampUsagePercentToBarWidth('invalid')).toBe(0);
  });

  it('prioriza EXCEEDED sobre WARNING y ordena por usagePercent descendente sin usar punto flotante', () => {
    const budgets: BudgetView[] = [
      makeBudget({
        id: 'ok-1',
        categoryName: 'Ocio',
        usagePercent: '40.00',
        alertStatus: 'OK',
      }),
      makeBudget({
        id: 'warn-1',
        categoryName: 'Transporte',
        usagePercent: '85.00',
        alertStatus: 'WARNING',
      }),
      makeBudget({
        id: 'exc-low',
        categoryName: 'Servicios',
        usagePercent: '115.50',
        alertStatus: 'EXCEEDED',
      }),
      makeBudget({
        id: 'exc-high',
        categoryName: 'Alimentación',
        usagePercent: '140.00',
        alertStatus: 'EXCEEDED',
      }),
    ];

    const alerts = selectDashboardBudgetAlerts(budgets);
    expect(alerts.map((item) => item.id)).toEqual(['exc-high', 'exc-low', 'warn-1']);
  });

  it('construye feedback claro de copia incluyendo creados, duplicados y categorías archivadas', () => {
    expect(
      formatCopyBudgetsFeedback({
        sourceYearMonth: '2026-02',
        targetYearMonth: '2026-03',
        createdCount: 2,
        skippedExistingCount: 1,
        skippedInactiveCategoryCount: 1,
        createdBudgets: [],
      }),
    ).toBe(
      'Se copiaron 2 presupuestos de Febrero 2026 a Marzo 2026. (1 omitido por ya existir, 1 omitido por categoría archivada).',
    );
  });

  it('valida schemas de crear y editar (rechaza monto <= 0, >2 decimales, umbral fuera de 1..100 y PATCH vacío)', () => {
    const invalidCreate = createBudgetSchema.safeParse({
      categoryId: '33333333-3333-4333-8333-333333333333',
      currency: 'PEN',
      yearMonth: '2026-03',
      amount: '0.00',
      alertThresholdPercent: '101',
    });
    expect(invalidCreate.success).toBe(false);

    const invalidDecimals = createBudgetSchema.safeParse({
      categoryId: '33333333-3333-4333-8333-333333333333',
      currency: 'PEN',
      yearMonth: '2026-03',
      amount: '100.123',
      alertThresholdPercent: '80',
    });
    expect(invalidDecimals.success).toBe(false);

    const validCreate = createBudgetSchema.parse({
      categoryId: '33333333-3333-4333-8333-333333333333',
      currency: 'PEN',
      yearMonth: '2026-03',
      amount: '500.5',
      alertThresholdPercent: '80',
    });
    expect(buildCreateBudgetPayload(validCreate)).toEqual({
      categoryId: '33333333-3333-4333-8333-333333333333',
      currency: 'PEN',
      yearMonth: '2026-03',
      amount: '500.50',
      alertThresholdPercent: 80,
    });

    const original = makeBudget({ amount: '500.00', alertThresholdPercent: 80 });
    const updateSchema = createUpdateBudgetSchema(original);

    const unchangedResult = updateSchema.safeParse({
      amount: '500',
      alertThresholdPercent: '80',
    });
    expect(unchangedResult.success).toBe(false);
    expect(
      buildUpdateBudgetPayload({ amount: '500', alertThresholdPercent: '80' }, original),
    ).toEqual({});

    expect(
      buildUpdateBudgetPayload({ amount: '650.5', alertThresholdPercent: '80' }, original),
    ).toEqual({ amount: '650.50' });
  });
});
