import { z } from 'zod';
import { isValidGregorianDateString } from '@/lib/formatters';
import {
  compareMoney,
  isPositiveMoneyString,
  isValidMoneyString,
  normalizeMoney,
} from '@/lib/money';
import type { CreateGoalPayload, GoalView, UpdateGoalPayload } from '@/types/goals';

export const GOAL_MAX_AMOUNT = '999999999999.99';
export const GOAL_NAME_MAX_LENGTH = 100;
export const GOAL_NOTES_MAX_LENGTH = 500;

function isValidGoalTargetAmountInput(rawValue: string): boolean {
  const trimmed = rawValue.trim();
  if (!isValidMoneyString(trimmed) || !isPositiveMoneyString(trimmed)) {
    return false;
  }
  return compareMoney(trimmed, GOAL_MAX_AMOUNT) <= 0;
}

function isValidOptionalGregorianDate(rawValue: string): boolean {
  const trimmed = rawValue.trim();
  if (trimmed.length === 0) {
    return true;
  }
  return isValidGregorianDateString(trimmed);
}

export const createGoalSchema = z.object({
  fundId: z.string().trim().min(1, 'Selecciona un fondo disponible.'),
  name: z
    .string()
    .trim()
    .min(1, 'Ingresa un nombre para la meta.')
    .max(GOAL_NAME_MAX_LENGTH, 'El nombre no puede superar los 100 caracteres.'),
  targetAmount: z
    .string()
    .trim()
    .min(1, 'Ingresa un monto objetivo.')
    .refine(
      isValidGoalTargetAmountInput,
      'Ingresa un monto positivo (máximo 2 decimales y hasta 999999999999.99).',
    ),
  targetDate: z
    .string()
    .trim()
    .refine(
      isValidOptionalGregorianDate,
      'Ingresa una fecha calendario válida en formato YYYY-MM-DD.',
    ),
  notes: z
    .string()
    .trim()
    .max(GOAL_NOTES_MAX_LENGTH, 'Las notas no pueden superar los 500 caracteres.'),
});

export type CreateGoalFormValues = z.infer<typeof createGoalSchema>;

export interface UpdateGoalFormValues {
  name: string;
  targetAmount: string;
  targetDate: string;
  notes: string;
}

export function createUpdateGoalSchema(originalGoal: GoalView) {
  const originalName = originalGoal.name.trim();
  const originalNormalizedTarget = normalizeMoney(originalGoal.targetAmount);
  const originalTargetDate = originalGoal.targetDate ?? null;
  const originalNotes = originalGoal.notes?.trim() ? originalGoal.notes.trim() : null;

  return z
    .object({
      name: z
        .string()
        .trim()
        .min(1, 'Ingresa un nombre para la meta.')
        .max(GOAL_NAME_MAX_LENGTH, 'El nombre no puede superar los 100 caracteres.'),
      targetAmount: z
        .string()
        .trim()
        .min(1, 'Ingresa un monto objetivo.')
        .refine(
          isValidGoalTargetAmountInput,
          'Ingresa un monto positivo (máximo 2 decimales y hasta 999999999999.99).',
        ),
      targetDate: z
        .string()
        .trim()
        .refine(
          isValidOptionalGregorianDate,
          'Ingresa una fecha calendario válida en formato YYYY-MM-DD.',
        ),
      notes: z
        .string()
        .trim()
        .max(GOAL_NOTES_MAX_LENGTH, 'Las notas no pueden superar los 500 caracteres.'),
    })
    .superRefine((values, ctx) => {
      if (!isValidGoalTargetAmountInput(values.targetAmount)) {
        return;
      }

      const nextName = values.name.trim();
      const nextNormalizedTarget = normalizeMoney(values.targetAmount.trim());
      const nextTargetDate = values.targetDate.trim() || null;
      const nextNotes = values.notes.trim() || null;

      if (
        nextName === originalName &&
        nextNormalizedTarget === originalNormalizedTarget &&
        nextTargetDate === originalTargetDate &&
        nextNotes === originalNotes
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['name'],
          message: 'Modifica al menos un campo antes de guardar.',
        });
      }
    });
}

export function buildCreateGoalPayload(values: CreateGoalFormValues): CreateGoalPayload {
  const trimmedDate = values.targetDate.trim();
  const trimmedNotes = values.notes.trim();

  const payload: CreateGoalPayload = {
    fundId: values.fundId.trim(),
    name: values.name.trim(),
    targetAmount: normalizeMoney(values.targetAmount.trim()),
  };

  if (trimmedDate.length > 0) {
    payload.targetDate = trimmedDate;
  }

  if (trimmedNotes.length > 0) {
    payload.notes = trimmedNotes;
  }

  return payload;
}

export function buildUpdateGoalPayload(
  values: UpdateGoalFormValues,
  originalGoal: GoalView,
): UpdateGoalPayload {
  const payload: UpdateGoalPayload = {};

  const nextName = values.name.trim();
  if (nextName !== originalGoal.name.trim()) {
    payload.name = nextName;
  }

  const nextNormalizedTarget = normalizeMoney(values.targetAmount.trim());
  if (nextNormalizedTarget !== normalizeMoney(originalGoal.targetAmount)) {
    payload.targetAmount = nextNormalizedTarget;
  }

  const nextTargetDate = values.targetDate.trim() || null;
  const originalTargetDate = originalGoal.targetDate ?? null;
  if (nextTargetDate !== originalTargetDate) {
    payload.targetDate = nextTargetDate;
  }

  const nextNotes = values.notes.trim() || null;
  const originalNotes = originalGoal.notes?.trim() ? originalGoal.notes.trim() : null;
  if (nextNotes !== originalNotes) {
    payload.notes = nextNotes;
  }

  return payload;
}
