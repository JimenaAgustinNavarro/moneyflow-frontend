import { z } from 'zod';
import { isValidMonthString } from '@/lib/dashboard-utils';
import {
  compareMoney,
  isPositiveMoneyString,
  isValidMoneyString,
  normalizeMoney,
} from '@/lib/money';
import type {
  BudgetView,
  CreateBudgetPayload,
  UpdateBudgetPayload,
} from '@/types/budgets';

export const BUDGET_MAX_AMOUNT = '999999999999.99';
export const BUDGET_THRESHOLD_MIN = 1;
export const BUDGET_THRESHOLD_MAX = 100;
export const BUDGET_DEFAULT_THRESHOLD = 80;

export const BUDGET_CURRENCIES = ['PEN', 'USD'] as const;

export const BUDGET_CURRENCY_LABELS: Record<(typeof BUDGET_CURRENCIES)[number], string> = {
  PEN: 'Soles (PEN)',
  USD: 'Dólares (USD)',
};

const INTEGER_REGEX = /^\d+$/;

function isValidBudgetAmountInput(rawValue: string): boolean {
  const trimmed = rawValue.trim();
  if (!isValidMoneyString(trimmed) || !isPositiveMoneyString(trimmed)) {
    return false;
  }
  return compareMoney(trimmed, BUDGET_MAX_AMOUNT) <= 0;
}

function isValidThresholdInput(rawValue: string): boolean {
  const trimmed = rawValue.trim();
  if (!INTEGER_REGEX.test(trimmed)) {
    return false;
  }
  const parsed = Number.parseInt(trimmed, 10);
  return parsed >= BUDGET_THRESHOLD_MIN && parsed <= BUDGET_THRESHOLD_MAX;
}

export const createBudgetSchema = z.object({
  categoryId: z.string().trim().min(1, 'Selecciona una categoría de gasto.'),
  currency: z.enum(BUDGET_CURRENCIES, {
    message: 'Selecciona una moneda válida (PEN o USD).',
  }),
  yearMonth: z
    .string()
    .trim()
    .refine(isValidMonthString, 'El mes debe tener formato YYYY-MM válido.'),
  amount: z
    .string()
    .trim()
    .min(1, 'Ingresa un monto límite.')
    .refine(
      isValidBudgetAmountInput,
      'Ingresa un monto positivo (máximo 2 decimales y hasta 999999999999.99).',
    ),
  alertThresholdPercent: z
    .string()
    .trim()
    .min(1, 'Ingresa un umbral de alerta.')
    .refine(
      isValidThresholdInput,
      'El umbral de alerta debe ser un número entero entre 1 y 100.',
    ),
});

export type CreateBudgetFormValues = z.infer<typeof createBudgetSchema>;

export function createUpdateBudgetSchema(originalBudget: BudgetView) {
  const originalNormalizedAmount = normalizeMoney(originalBudget.amount);
  const originalThreshold = originalBudget.alertThresholdPercent;

  return z
    .object({
      amount: z
        .string()
        .trim()
        .min(1, 'Ingresa un monto límite.')
        .refine(
          isValidBudgetAmountInput,
          'Ingresa un monto positivo (máximo 2 decimales y hasta 999999999999.99).',
        ),
      alertThresholdPercent: z
        .string()
        .trim()
        .min(1, 'Ingresa un umbral de alerta.')
        .refine(
          isValidThresholdInput,
          'El umbral de alerta debe ser un número entero entre 1 y 100.',
        ),
    })
    .superRefine((values, ctx) => {
      const nextNormalizedAmount = normalizeMoney(values.amount.trim());
      const nextThreshold = Number.parseInt(values.alertThresholdPercent.trim(), 10);

      if (
        nextNormalizedAmount === originalNormalizedAmount &&
        nextThreshold === originalThreshold
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['amount'],
          message: 'Modifica el monto o el umbral de alerta antes de guardar.',
        });
      }
    });
}

export type UpdateBudgetFormValues = {
  amount: string;
  alertThresholdPercent: string;
};

export function buildCreateBudgetPayload(values: CreateBudgetFormValues): CreateBudgetPayload {
  return {
    categoryId: values.categoryId.trim(),
    currency: values.currency,
    yearMonth: values.yearMonth.trim(),
    amount: normalizeMoney(values.amount.trim()),
    alertThresholdPercent: Number.parseInt(values.alertThresholdPercent.trim(), 10),
  };
}

export function buildUpdateBudgetPayload(
  values: UpdateBudgetFormValues,
  originalBudget: BudgetView,
): UpdateBudgetPayload {
  const payload: UpdateBudgetPayload = {};
  const nextNormalizedAmount = normalizeMoney(values.amount.trim());
  const nextThreshold = Number.parseInt(values.alertThresholdPercent.trim(), 10);

  if (nextNormalizedAmount !== normalizeMoney(originalBudget.amount)) {
    payload.amount = nextNormalizedAmount;
  }

  if (nextThreshold !== originalBudget.alertThresholdPercent) {
    payload.alertThresholdPercent = nextThreshold;
  }

  return payload;
}
