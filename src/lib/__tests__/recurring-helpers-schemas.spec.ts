import { describe, expect, it } from 'vitest';
import { getTodayLimaDateString } from '@/lib/formatters';
import {
  countOccurrencesByChip,
  extractAnchorDayFromDate,
  filterCompatibleCategories,
  filterCompatibleFunds,
  filterOccurrencesByChip,
  getOccurrenceVisualStatus,
  getRelativeDueLabel,
  resolveDefaultFundForOccurrence,
  sortCurrencyTotals,
} from '@/lib/recurring-helpers';
import {
  buildCreateRecurringRulePayload,
  buildPayRecurringFingerprint,
  buildPayRecurringOccurrencePayload,
  buildUpdateRecurringRulePayload,
  createRecurringRuleSchema,
} from '@/lib/recurring-schemas';
import type { CategoryView } from '@/types/categories';
import type { FundView } from '@/types/funds';
import type { RecurringOccurrenceView, RecurringRuleView } from '@/types/recurring';

const BASE_RULE: RecurringRuleView = {
  id: 'rule-1',
  name: 'Internet Fibra',
  kind: 'EXPENSE',
  amount: '140.00',
  currency: 'PEN',
  frequency: 'MONTHLY',
  startDate: '2026-11-01',
  endDate: null,
  anchorDay: 1,
  categoryId: 'cat-1',
  defaultFundId: 'fund-1',
  notes: 'Pago mensual',
  isActive: true,
  isArchived: false,
  createdAt: '2026-11-01T05:00:00.000Z',
  updatedAt: '2026-11-01T05:00:00.000Z',
};

describe('recurring-schemas y recurring-helpers (Casos Oráculo)', () => {
  it('Caso Oráculo 1: ventana 19:00-23:59 Lima (UTC+0 día siguiente)', () => {
    const now = new Date('2026-11-29T02:30:00.000Z');
    expect(getTodayLimaDateString(now)).toBe('2026-11-28');
    expect(getRelativeDueLabel('2026-11-28', '2026-11-28')).toBe('HOY');
    expect(getRelativeDueLabel('2026-11-29', '2026-11-28')).toBe('Mañana');
    expect(getRelativeDueLabel('2026-11-27', '2026-11-28')).toBe('Venció ayer');
  });

  it('Caso Oráculo 2: rechaza fechas gregorianas inválidas y endDate < startDate', () => {
    for (const invalidDate of ['2026-02-29', '2026-02-31', '2026-04-31']) {
      const res = createRecurringRuleSchema.safeParse({
        name: 'Prueba',
        kind: 'EXPENSE',
        amount: '100.00',
        currency: 'PEN',
        frequency: 'MONTHLY',
        startDate: invalidDate,
        endDate: '',
        categoryId: 'cat-1',
        defaultFundId: '',
        notes: '',
      });
      expect(res.success).toBe(false);
    }

    const rangeRes = createRecurringRuleSchema.safeParse({
      name: 'Prueba',
      kind: 'EXPENSE',
      amount: '100.00',
      currency: 'PEN',
      frequency: 'MONTHLY',
      startDate: '2026-11-15',
      endDate: '2026-11-10',
      categoryId: 'cat-1',
      defaultFundId: '',
      notes: '',
    });
    expect(rangeRes.success).toBe(false);
  });

  it('Caso Oráculo 3: rechaza montos inválidos y normaliza 140.5 a 140.50', () => {
    for (const badAmount of ['0', '-10', '10.123', '1e4', '1000000000000.00']) {
      const res = createRecurringRuleSchema.safeParse({
        name: 'Prueba',
        kind: 'EXPENSE',
        amount: badAmount,
        currency: 'PEN',
        frequency: 'MONTHLY',
        startDate: '2026-11-01',
        endDate: '',
        categoryId: 'cat-1',
        defaultFundId: '',
        notes: '',
      });
      expect(res.success).toBe(false);
    }

    const payload = buildCreateRecurringRulePayload({
      name: 'Internet',
      kind: 'EXPENSE',
      amount: '140.5',
      currency: 'PEN',
      frequency: 'MONTHLY',
      startDate: '2026-11-01',
      endDate: '',
      categoryId: 'cat-1',
      defaultFundId: '',
      notes: '',
    });
    expect(payload.amount).toBe('140.50');
  });

  it('Caso Oráculo 4: createRule jamás incluye anchorDay; updateRule jamás incluye anchorDay/kind/currency y diff vacío retorna null', () => {
    const createPayload = buildCreateRecurringRulePayload({
      name: 'Internet',
      kind: 'EXPENSE',
      amount: '140.00',
      currency: 'PEN',
      frequency: 'MONTHLY',
      startDate: '2026-11-15',
      endDate: '',
      categoryId: 'cat-1',
      defaultFundId: '',
      notes: '',
    });
    expect('anchorDay' in createPayload).toBe(false);
    expect(extractAnchorDayFromDate('2026-11-15')).toBe(15);

    const noDiff = buildUpdateRecurringRulePayload(BASE_RULE, {
      name: BASE_RULE.name,
      amount: BASE_RULE.amount,
      frequency: BASE_RULE.frequency,
      startDate: BASE_RULE.startDate,
      endDate: '',
      categoryId: BASE_RULE.categoryId,
      defaultFundId: BASE_RULE.defaultFundId ?? '',
      notes: BASE_RULE.notes ?? '',
    });
    expect(noDiff).toBeNull();

    const clearedDiff = buildUpdateRecurringRulePayload(BASE_RULE, {
      name: BASE_RULE.name,
      amount: BASE_RULE.amount,
      frequency: BASE_RULE.frequency,
      startDate: BASE_RULE.startDate,
      endDate: '',
      categoryId: BASE_RULE.categoryId,
      defaultFundId: '',
      notes: '',
    });
    expect(clearedDiff).toEqual({
      defaultFundId: null,
      notes: null,
    });
    expect('anchorDay' in (clearedDiff ?? {})).toBe(false);
    expect('kind' in (clearedDiff ?? {})).toBe(false);
    expect('currency' in (clearedDiff ?? {})).toBe(false);
  });

  it('separa estados visuales, chips, monedas PEN->USD y filtros de fondos/categorías', () => {
    const occs: RecurringOccurrenceView[] = [
      {
        id: '1',
        ruleId: 'r1',
        ruleName: 'Vencida',
        kind: 'EXPENSE',
        currency: 'PEN',
        frequency: 'MONTHLY',
        categoryId: 'c1',
        defaultFundId: null,
        ruleIsActive: true,
        ruleIsArchived: false,
        scheduledDate: '2026-11-20',
        expectedAmount: '50.00',
        status: 'PENDING',
        isOverdue: true,
        paidTransactionId: null,
        paidAmount: null,
        paidAt: null,
        skippedAt: null,
        lastVoidedTransactionId: null,
        lastVoidedAt: null,
        createdAt: '2026-11-01T00:00:00.000Z',
        updatedAt: '2026-11-01T00:00:00.000Z',
      },
      {
        id: '2',
        ruleId: 'r1',
        ruleName: 'Pendiente',
        kind: 'EXPENSE',
        currency: 'USD',
        frequency: 'MONTHLY',
        categoryId: 'c1',
        defaultFundId: null,
        ruleIsActive: true,
        ruleIsArchived: false,
        scheduledDate: '2026-11-30',
        expectedAmount: '20.00',
        status: 'PENDING',
        isOverdue: false,
        paidTransactionId: null,
        paidAmount: null,
        paidAt: null,
        skippedAt: null,
        lastVoidedTransactionId: null,
        lastVoidedAt: null,
        createdAt: '2026-11-01T00:00:00.000Z',
        updatedAt: '2026-11-01T00:00:00.000Z',
      },
    ];

    expect(getOccurrenceVisualStatus(occs[0])).toBe('OVERDUE');
    expect(getOccurrenceVisualStatus(occs[1])).toBe('PENDING');
    expect(countOccurrencesByChip(occs)).toEqual({
      ALL: 2,
      OVERDUE: 1,
      PENDING: 1,
      PAID: 0,
      SKIPPED: 0,
    });
    expect(filterOccurrencesByChip(occs, 'OVERDUE')).toHaveLength(1);

    const sorted = sortCurrencyTotals([
      {
        currency: 'USD',
        pendingIncome: '0.00',
        pendingExpense: '20.00',
        paidIncome: '0.00',
        paidExpense: '0.00',
        pendingCount: 1,
        overdueCount: 0,
      },
      {
        currency: 'PEN',
        pendingIncome: '0.00',
        pendingExpense: '50.00',
        paidIncome: '0.00',
        paidExpense: '0.00',
        pendingCount: 1,
        overdueCount: 1,
      },
    ]);
    expect(sorted.map((t) => t.currency)).toEqual(['PEN', 'USD']);

    const funds: FundView[] = [
      {
        id: 'f-arch',
        name: 'Archivado',
        type: 'BANK',
        currency: 'PEN',
        balance: '100.00',
        color: null,
        icon: null,
        allowNegativeBalance: false,
        isArchived: true,
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 'f-usd',
        name: 'USD',
        type: 'BANK',
        currency: 'USD',
        balance: '100.00',
        color: null,
        icon: null,
        allowNegativeBalance: false,
        isArchived: false,
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 'f-pen',
        name: 'PEN',
        type: 'BANK',
        currency: 'PEN',
        balance: '100.00',
        color: null,
        icon: null,
        allowNegativeBalance: false,
        isArchived: false,
        createdAt: '',
        updatedAt: '',
      },
    ];

    expect(filterCompatibleFunds(funds, 'PEN').map((f) => f.id)).toEqual(['f-pen']);
    expect(resolveDefaultFundForOccurrence(funds, 'PEN', 'f-arch')).toBe('f-pen');
    expect(resolveDefaultFundForOccurrence(funds, 'PEN', 'f-usd')).toBe('f-pen');

    const categories: CategoryView[] = [
      {
        id: 'c-exp',
        userId: 'user-1',
        name: 'Servicios',
        kind: 'EXPENSE',
        color: null,
        icon: null,
        isSystem: false,
        isArchived: false,
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 'c-arch',
        userId: 'user-1',
        name: 'Vieja',
        kind: 'EXPENSE',
        color: null,
        icon: null,
        isSystem: false,
        isArchived: true,
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 'c-inc',
        userId: 'user-1',
        name: 'Sueldo',
        kind: 'INCOME',
        color: null,
        icon: null,
        isSystem: false,
        isArchived: false,
        createdAt: '',
        updatedAt: '',
      },
    ];
    expect(filterCompatibleCategories(categories, 'EXPENSE').map((c) => c.id)).toEqual(['c-exp']);
    expect(filterCompatibleCategories(categories, 'EXPENSE', 'c-arch').map((c) => c.id)).toEqual([
      'c-exp',
      'c-arch',
    ]);

    const payPayload = buildPayRecurringOccurrencePayload({
      fundId: 'f-pen',
      amount: '140.5',
      occurredOn: '2026-11-28',
      description: '',
      notes: '',
    });
    expect(buildPayRecurringFingerprint('occ-1', payPayload)).toBe(
      'PAY_RECURRING:occ-1:{"fundId":"f-pen","amount":"140.50","occurredOn":"2026-11-28"}',
    );
  });
});
