import { describe, expect, it } from 'vitest';
import {
  buildCreateGoalPayload,
  buildUpdateGoalPayload,
  createGoalSchema,
  createUpdateGoalSchema,
} from '@/lib/goals-schemas';
import type { GoalView } from '@/types/goals';

const ORIGINAL_GOAL: GoalView = {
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
};

describe('goals-schemas', () => {
  it('valida createGoalSchema con fecha gregoriana válida y rechaza 2026-02-31, 2026-02-29 y monto > 999999999999.99', () => {
    const valid = createGoalSchema.safeParse({
      fundId: '44444444-4444-4444-8444-444444444444',
      name: 'Viaje Cusco',
      targetAmount: '2500.5',
      targetDate: '2028-02-29',
      notes: 'Bisiesto válido',
    });
    expect(valid.success).toBe(true);

    const invalidFeb31 = createGoalSchema.safeParse({
      fundId: '44444444-4444-4444-8444-444444444444',
      name: 'Meta',
      targetAmount: '100.00',
      targetDate: '2026-02-31',
      notes: '',
    });
    expect(invalidFeb31.success).toBe(false);

    const invalidNonLeap = createGoalSchema.safeParse({
      fundId: '44444444-4444-4444-8444-444444444444',
      name: 'Meta',
      targetAmount: '100.00',
      targetDate: '2026-02-29',
      notes: '',
    });
    expect(invalidNonLeap.success).toBe(false);

    const overflowAmount = createGoalSchema.safeParse({
      fundId: '44444444-4444-4444-8444-444444444444',
      name: 'Meta',
      targetAmount: '1000000000000.00',
      targetDate: '',
      notes: '',
    });
    expect(overflowAmount.success).toBe(false);
  });

  it('normaliza payload de creación con buildCreateGoalPayload', () => {
    expect(
      buildCreateGoalPayload({
        fundId: ' 44444444-4444-4444-8444-444444444444 ',
        name: '  Laptop Nueva  ',
        targetAmount: '3500',
        targetDate: '',
        notes: '   ',
      }),
    ).toEqual({
      fundId: '44444444-4444-4444-8444-444444444444',
      name: 'Laptop Nueva',
      targetAmount: '3500.00',
    });
  });

  it('bloquea PATCH {} en createUpdateGoalSchema cuando no hay cambios reales (incluyendo "6000" vs "6000.00")', () => {
    const schema = createUpdateGoalSchema(ORIGINAL_GOAL);
    const unchanged = schema.safeParse({
      name: 'Fondo de Emergencia',
      targetAmount: '6000',
      targetDate: '2026-12-31',
      notes: 'Meta anual prioritaria',
    });

    expect(unchanged.success).toBe(false);
    if (!unchanged.success) {
      expect(unchanged.error.issues[0]?.message).toBe('Modifica al menos un campo antes de guardar.');
    }
  });

  it('emite { targetDate: null, notes: null } en buildUpdateGoalPayload al limpiar fecha y notas y omite campos sin cambio', () => {
    const payload = buildUpdateGoalPayload(
      {
        name: 'Fondo de Emergencia',
        targetAmount: '6000',
        targetDate: '',
        notes: '   ',
      },
      ORIGINAL_GOAL,
    );

    expect(payload).toEqual({
      targetDate: null,
      notes: null,
    });

    const goalWithoutOptionals: GoalView = {
      ...ORIGINAL_GOAL,
      targetDate: null,
      notes: null,
    };

    expect(
      buildUpdateGoalPayload(
        {
          name: 'Fondo Renovado',
          targetAmount: '6000.00',
          targetDate: '',
          notes: '',
        },
        goalWithoutOptionals,
      ),
    ).toEqual({
      name: 'Fondo Renovado',
    });
  });
});
