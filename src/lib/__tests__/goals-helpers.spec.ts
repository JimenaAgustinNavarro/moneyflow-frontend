import { describe, expect, it } from 'vitest';
import {
  clampGoalProgressToBarWidth,
  getAvailableFundsForNewGoal,
  selectDashboardSavingsGoals,
  sortGoalTotalsByCurrency,
} from '@/lib/goals-helpers';
import type { FundView } from '@/types/funds';
import type { GoalCurrencyTotalsView, GoalView } from '@/types/goals';

function makeGoal(overrides: Partial<GoalView> = {}): GoalView {
  return {
    id: '77777777-7777-4777-8777-777777777777',
    fundId: '44444444-4444-4444-8444-444444444444',
    fundName: 'Fondo Emergencia',
    fundType: 'SAVINGS',
    fundColor: '#0EA5E9',
    fundIcon: 'PiggyBank',
    fundIsArchived: false,
    currency: 'PEN',
    name: 'Fondo de Emergencia',
    targetAmount: '6000.00',
    currentAmount: '1500.00',
    remainingAmount: '4500.00',
    exceededAmount: '0.00',
    progressPercent: '25.00',
    targetDate: '2026-12-31',
    monthlySuggestedAmount: '450.00',
    isOverdue: false,
    notes: 'Meta anual prioritaria',
    status: 'ACTIVE',
    completedAt: null,
    archivedAt: null,
    createdAt: '2026-03-01T10:00:00.000Z',
    updatedAt: '2026-03-01T10:00:00.000Z',
    ...overrides,
  };
}

function makeFund(overrides: Partial<FundView> = {}): FundView {
  return {
    id: '44444444-4444-4444-8444-444444444444',
    name: 'Fondo Emergencia',
    type: 'SAVINGS',
    currency: 'PEN',
    color: '#0EA5E9',
    icon: 'PiggyBank',
    allowNegativeBalance: false,
    isArchived: false,
    balance: '1500.00',
    createdAt: '2026-03-01T10:00:00.000Z',
    updatedAt: '2026-03-01T10:00:00.000Z',
    ...overrides,
  };
}

describe('goals-helpers', () => {
  it('ordena totalsByCurrency colocando PEN antes que USD', () => {
    const usdTotal: GoalCurrencyTotalsView = {
      currency: 'USD',
      totalTarget: '1000.00',
      totalCurrent: '500.00',
      totalRemaining: '500.00',
      totalExceeded: '0.00',
      progressPercent: '50.00',
      goalCount: 1,
      activeCount: 1,
      completedCount: 0,
      archivedCount: 0,
    };
    const penTotal: GoalCurrencyTotalsView = {
      currency: 'PEN',
      totalTarget: '6000.00',
      totalCurrent: '1500.00',
      totalRemaining: '4500.00',
      totalExceeded: '0.00',
      progressPercent: '25.00',
      goalCount: 2,
      activeCount: 1,
      completedCount: 1,
      archivedCount: 0,
    };

    const sorted = sortGoalTotalsByCurrency([usdTotal, penTotal]);
    expect(sorted.map((item) => item.currency)).toEqual(['PEN', 'USD']);
  });

  it('limita clampGoalProgressToBarWidth al rango [0, 100] usando BigInt incluyendo "125.10" y negativos', () => {
    expect(clampGoalProgressToBarWidth('125.10')).toBe(100);
    expect(clampGoalProgressToBarWidth('100.00')).toBe(100);
    expect(clampGoalProgressToBarWidth('42.75')).toBe(42.75);
    expect(clampGoalProgressToBarWidth('0.00')).toBe(0);
    expect(clampGoalProgressToBarWidth('-15.00')).toBe(0);
    expect(clampGoalProgressToBarWidth('invalido')).toBe(0);
  });

  it('prioriza en selectDashboardSavingsGoals solo metas ACTIVE, vencidas primero, luego fecha más cercana y mayor progreso', () => {
    const completed = makeGoal({ id: 'g-completed', status: 'COMPLETED', isOverdue: false });
    const archived = makeGoal({ id: 'g-archived', status: 'ARCHIVED', isOverdue: false });
    const overdue = makeGoal({
      id: 'g-overdue',
      name: 'Meta Vencida',
      isOverdue: true,
      targetDate: '2026-01-15',
      progressPercent: '10.00',
    });
    const soonLow = makeGoal({
      id: 'g-soon-low',
      name: 'Meta Cercana Menor',
      targetDate: '2026-06-30',
      progressPercent: '40.00',
    });
    const soonHigh = makeGoal({
      id: 'g-soon-high',
      name: 'Meta Cercana Mayor',
      targetDate: '2026-06-30',
      progressPercent: '85.50',
    });
    const noDate = makeGoal({
      id: 'g-nodate',
      name: 'Meta Sin Fecha',
      targetDate: null,
      progressPercent: '99.00',
    });

    const selected = selectDashboardSavingsGoals(
      [completed, archived, noDate, soonLow, overdue, soonHigh],
      4,
    );

    expect(selected.map((goal) => goal.id)).toEqual([
      'g-overdue',
      'g-soon-high',
      'g-soon-low',
      'g-nodate',
    ]);
  });

  it('filtra en getAvailableFundsForNewGoal solo fondos no archivados sin meta ACTIVE', () => {
    const activeFreeUsd = makeFund({ id: 'f-usd', name: 'Ahorro USD', currency: 'USD' });
    const activeFreePen = makeFund({ id: 'f-pen', name: 'Ahorro PEN', currency: 'PEN' });
    const activeBusy = makeFund({ id: 'f-busy', name: 'Ocupado PEN', currency: 'PEN' });
    const archivedFund = makeFund({
      id: 'f-arch',
      name: 'Archivado',
      currency: 'PEN',
      isArchived: true,
    });

    const available = getAvailableFundsForNewGoal(
      [activeFreeUsd, archivedFund, activeBusy, activeFreePen],
      new Set(['f-busy']),
    );

    expect(available.map((fund) => fund.id)).toEqual(['f-pen', 'f-usd']);
  });
});
