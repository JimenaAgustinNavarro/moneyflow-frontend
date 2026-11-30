import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, fetchFromApi } from '@/lib/api-client';
import { recurringApi } from '@/lib/recurring-api';
import type {
  ArchiveRecurringRuleResponse,
  CreateRecurringRuleResponse,
  GetRecurringRuleResponse,
  ListRecurringOccurrencesResponse,
  ListRecurringRulesResponse,
  OccurrenceStatusResponse,
  PayRecurringOccurrenceResponse,
  RecurringOccurrenceView,
  RecurringRuleView,
  UpdateRecurringRuleResponse,
} from '@/types/recurring';

vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return {
    ...actual,
    fetchFromApi: vi.fn(),
  };
});

const mockedFetchFromApi = vi.mocked(fetchFromApi);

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

const SAMPLE_OCCURRENCE: RecurringOccurrenceView = {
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
  scheduledDate: '2026-11-28',
  expectedAmount: '1500.00',
  status: 'PENDING',
  isOverdue: false,
  paidTransactionId: null,
  paidAmount: null,
  paidAt: null,
  skippedAt: null,
  lastVoidedTransactionId: null,
  lastVoidedAt: null,
  createdAt: '2026-11-01T05:00:00.000Z',
  updatedAt: '2026-11-01T05:00:00.000Z',
};

describe('recurringApi', () => {
  beforeEach(() => {
    mockedFetchFromApi.mockReset();
  });

  it('cubre los 11 endpoints de /api/v1/recurring con métodos y query params correctos', async () => {
    const createRes: CreateRecurringRuleResponse = { rule: SAMPLE_RULE, materializedCount: 2 };
    mockedFetchFromApi.mockResolvedValueOnce(createRes);
    await expect(
      recurringApi.createRule({
        name: 'Alquiler',
        kind: 'EXPENSE',
        amount: '1500.00',
        currency: 'PEN',
        frequency: 'MONTHLY',
        startDate: '2026-11-01',
        categoryId: 'cat-1',
      }),
    ).resolves.toEqual(createRes);
    expect(mockedFetchFromApi).toHaveBeenLastCalledWith('/api/v1/recurring/rules', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Alquiler',
        kind: 'EXPENSE',
        amount: '1500.00',
        currency: 'PEN',
        frequency: 'MONTHLY',
        startDate: '2026-11-01',
        categoryId: 'cat-1',
      }),
    });

    const listRulesRes: ListRecurringRulesResponse = { rules: [SAMPLE_RULE] };
    mockedFetchFromApi.mockResolvedValueOnce(listRulesRes);
    await recurringApi.listRules({ includeArchived: true, currency: 'PEN', kind: 'EXPENSE' });
    expect(mockedFetchFromApi).toHaveBeenLastCalledWith(
      '/api/v1/recurring/rules?includeArchived=true&currency=PEN&kind=EXPENSE',
    );

    const getRuleRes: GetRecurringRuleResponse = { rule: SAMPLE_RULE };
    mockedFetchFromApi.mockResolvedValueOnce(getRuleRes);
    await recurringApi.getRuleById('rule-1');
    expect(mockedFetchFromApi).toHaveBeenLastCalledWith('/api/v1/recurring/rules/rule-1');

    const updateRes: UpdateRecurringRuleResponse = { rule: SAMPLE_RULE };
    mockedFetchFromApi.mockResolvedValueOnce(updateRes);
    await recurringApi.updateRule('rule-1', { notes: null });
    expect(mockedFetchFromApi).toHaveBeenLastCalledWith('/api/v1/recurring/rules/rule-1', {
      method: 'PATCH',
      body: JSON.stringify({ notes: null }),
    });

    mockedFetchFromApi.mockResolvedValueOnce(getRuleRes);
    await recurringApi.pauseRule('rule-1');
    expect(mockedFetchFromApi).toHaveBeenLastCalledWith('/api/v1/recurring/rules/rule-1/pause', {
      method: 'POST',
      body: JSON.stringify({}),
    });

    mockedFetchFromApi.mockResolvedValueOnce(getRuleRes);
    await recurringApi.resumeRule('rule-1');
    expect(mockedFetchFromApi).toHaveBeenLastCalledWith('/api/v1/recurring/rules/rule-1/resume', {
      method: 'POST',
      body: JSON.stringify({}),
    });

    const archiveRes: ArchiveRecurringRuleResponse = {
      rule: { ...SAMPLE_RULE, isArchived: true, isActive: false },
      deletedPendingCount: 2,
    };
    mockedFetchFromApi.mockResolvedValueOnce(archiveRes);
    await recurringApi.archiveRule('rule-1');
    expect(mockedFetchFromApi).toHaveBeenLastCalledWith(
      '/api/v1/recurring/rules/rule-1/archive',
      { method: 'POST', body: JSON.stringify({}) },
    );

    const listOccRes: ListRecurringOccurrencesResponse = {
      horizonStart: '2026-11-28',
      horizonEnd: '2027-01-27',
      occurrences: [SAMPLE_OCCURRENCE],
      totalsByCurrency: [
        {
          currency: 'PEN',
          pendingIncome: '0.00',
          pendingExpense: '1500.00',
          paidIncome: '0.00',
          paidExpense: '0.00',
          pendingCount: 1,
          overdueCount: 0,
        },
      ],
    };
    mockedFetchFromApi.mockResolvedValueOnce(listOccRes);
    await recurringApi.listOccurrences({ status: 'PENDING', currency: 'PEN' });
    expect(mockedFetchFromApi).toHaveBeenLastCalledWith(
      '/api/v1/recurring/occurrences?status=PENDING&currency=PEN',
    );

    const occStatusRes: OccurrenceStatusResponse = {
      occurrence: { ...SAMPLE_OCCURRENCE, status: 'SKIPPED' },
    };
    mockedFetchFromApi.mockResolvedValueOnce(occStatusRes);
    await recurringApi.skipOccurrence('occ-1');
    expect(mockedFetchFromApi).toHaveBeenLastCalledWith(
      '/api/v1/recurring/occurrences/occ-1/skip',
      { method: 'POST', body: JSON.stringify({}) },
    );

    mockedFetchFromApi.mockResolvedValueOnce({ occurrence: SAMPLE_OCCURRENCE });
    await recurringApi.unskipOccurrence('occ-1');
    expect(mockedFetchFromApi).toHaveBeenLastCalledWith(
      '/api/v1/recurring/occurrences/occ-1/unskip',
      { method: 'POST', body: JSON.stringify({}) },
    );

    const payRes: PayRecurringOccurrenceResponse = {
      occurrence: { ...SAMPLE_OCCURRENCE, status: 'PAID', paidTransactionId: 'tx-1' },
      transaction: {
        id: 'tx-1',
        type: 'EXPENSE',
        status: 'POSTED',
        amount: '1500.00',
        currency: 'PEN',
        occurredOn: '2026-11-28',
        recordedAt: '2026-11-29T02:30:00.000Z',
        description: 'Alquiler',
        notes: null,
        categoryId: 'cat-1',
        relatedTransactionId: null,
        idempotencyKey: 'idem-1',
        createdAt: '2026-11-29T02:30:00.000Z',
        updatedAt: '2026-11-29T02:30:00.000Z',
        entries: [],
        splits: [],
      },
      fundBalanceAfter: '3500.00',
    };
    mockedFetchFromApi.mockResolvedValueOnce(payRes);
    await recurringApi.payOccurrence(
      'occ-1',
      { fundId: 'fund-1', amount: '1500.00', occurredOn: '2026-11-28' },
      { idempotencyKey: 'idem-1' },
    );
    expect(mockedFetchFromApi).toHaveBeenLastCalledWith(
      '/api/v1/recurring/occurrences/occ-1/pay',
      {
        method: 'POST',
        headers: { 'Idempotency-Key': 'idem-1' },
        body: JSON.stringify({ fundId: 'fund-1', amount: '1500.00', occurredOn: '2026-11-28' }),
      },
    );
  });

  it('rechaza payOccurrence en cliente si falta Idempotency-Key, está vacío o supera 128 chars', () => {
    expect(() =>
      recurringApi.payOccurrence('occ-1', { fundId: 'fund-1' }),
    ).toThrow(ApiError);

    expect(() =>
      recurringApi.payOccurrence('occ-1', { fundId: 'fund-1' }, { idempotencyKey: '   ' }),
    ).toThrow(ApiError);

    expect(() =>
      recurringApi.payOccurrence(
        'occ-1',
        { fundId: 'fund-1' },
        { idempotencyKey: 'x'.repeat(129) },
      ),
    ).toThrow(ApiError);
  });
});
