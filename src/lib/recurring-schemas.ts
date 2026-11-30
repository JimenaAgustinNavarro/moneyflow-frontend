import { z } from 'zod';
import { isValidGregorianDateString } from '@/lib/formatters';
import { compareMoney, isPositiveMoneyString, normalizeMoney } from '@/lib/money';
import type {
  CreateRecurringRulePayload,
  PayRecurringOccurrencePayload,
  RecurringFrequencyValue,
  RecurringRuleView,
  UpdateRecurringRulePayload,
} from '@/types/recurring';

export const RECURRING_RULE_NAME_MAX_LENGTH = 120;
export const RECURRING_NOTES_MAX_LENGTH = 500;
export const RECURRING_DESCRIPTION_MAX_LENGTH = 200;
export const RECURRING_MAX_AMOUNT = '999999999999.99';

export const RECURRING_FREQUENCIES: readonly RecurringFrequencyValue[] = [
  'WEEKLY',
  'BIWEEKLY',
  'MONTHLY',
  'YEARLY',
];

export const RECURRING_FREQUENCY_LABELS: Record<RecurringFrequencyValue, string> = {
  WEEKLY: 'Semanal',
  BIWEEKLY: 'Quincenal',
  MONTHLY: 'Mensual',
  YEARLY: 'Anual',
};

const recurringMoneySchema = z
  .string()
  .trim()
  .min(1, 'El monto es obligatorio.')
  .refine((val) => isPositiveMoneyString(val), {
    message: 'Ingresa un monto válido mayor a 0 con hasta 2 decimales.',
  })
  .refine(
    (val) => !isPositiveMoneyString(val) || compareMoney(normalizeMoney(val), RECURRING_MAX_AMOUNT) <= 0,
    {
      message: `El monto no puede exceder ${RECURRING_MAX_AMOUNT}.`,
    },
  );

const requiredGregorianDateSchema = z
  .string()
  .trim()
  .min(1, 'La fecha es obligatoria.')
  .refine((val) => isValidGregorianDateString(val), {
    message: 'Ingresa una fecha calendario válida (YYYY-MM-DD).',
  });

const optionalGregorianDateSchema = z
  .string()
  .trim()
  .refine((val) => val === '' || isValidGregorianDateString(val), {
    message: 'Ingresa una fecha calendario válida (YYYY-MM-DD).',
  });

export const createRecurringRuleSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'El nombre es obligatorio.')
      .max(
        RECURRING_RULE_NAME_MAX_LENGTH,
        `El nombre no puede exceder ${RECURRING_RULE_NAME_MAX_LENGTH} caracteres.`,
      ),
    kind: z.enum(['INCOME', 'EXPENSE'], {
      message: 'Selecciona un tipo válido.',
    }),
    amount: recurringMoneySchema,
    currency: z.enum(['PEN', 'USD'], {
      message: 'Selecciona una moneda válida.',
    }),
    frequency: z.enum(['WEEKLY', 'BIWEEKLY', 'MONTHLY', 'YEARLY'], {
      message: 'Selecciona una frecuencia válida.',
    }),
    startDate: requiredGregorianDateSchema,
    endDate: optionalGregorianDateSchema,
    categoryId: z.string().trim().min(1, 'Selecciona una categoría.'),
    defaultFundId: z.string().trim(),
    notes: z
      .string()
      .trim()
      .max(
        RECURRING_NOTES_MAX_LENGTH,
        `Las notas no pueden exceder ${RECURRING_NOTES_MAX_LENGTH} caracteres.`,
      ),
  })
  .refine((data) => !data.endDate || data.endDate >= data.startDate, {
    path: ['endDate'],
    message: 'La fecha de fin debe ser igual o posterior a la fecha de inicio.',
  });

export type CreateRecurringRuleFormValues = z.infer<typeof createRecurringRuleSchema>;

export const updateRecurringRuleSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'El nombre es obligatorio.')
      .max(
        RECURRING_RULE_NAME_MAX_LENGTH,
        `El nombre no puede exceder ${RECURRING_RULE_NAME_MAX_LENGTH} caracteres.`,
      ),
    amount: recurringMoneySchema,
    frequency: z.enum(['WEEKLY', 'BIWEEKLY', 'MONTHLY', 'YEARLY'], {
      message: 'Selecciona una frecuencia válida.',
    }),
    startDate: requiredGregorianDateSchema,
    endDate: optionalGregorianDateSchema,
    categoryId: z.string().trim().min(1, 'Selecciona una categoría.'),
    defaultFundId: z.string().trim(),
    notes: z
      .string()
      .trim()
      .max(
        RECURRING_NOTES_MAX_LENGTH,
        `Las notas no pueden exceder ${RECURRING_NOTES_MAX_LENGTH} caracteres.`,
      ),
  })
  .refine((data) => !data.endDate || data.endDate >= data.startDate, {
    path: ['endDate'],
    message: 'La fecha de fin debe ser igual o posterior a la fecha de inicio.',
  });

export type UpdateRecurringRuleFormValues = z.infer<typeof updateRecurringRuleSchema>;

export const payRecurringOccurrenceSchema = z.object({
  fundId: z.string().trim().min(1, 'Selecciona un fondo.'),
  amount: recurringMoneySchema,
  occurredOn: requiredGregorianDateSchema,
  description: z
    .string()
    .trim()
    .max(
      RECURRING_DESCRIPTION_MAX_LENGTH,
      `La descripción no puede exceder ${RECURRING_DESCRIPTION_MAX_LENGTH} caracteres.`,
    ),
  notes: z
    .string()
    .trim()
    .max(
      RECURRING_NOTES_MAX_LENGTH,
      `Las notas no pueden exceder ${RECURRING_NOTES_MAX_LENGTH} caracteres.`,
    ),
});

export type PayRecurringOccurrenceFormValues = z.infer<typeof payRecurringOccurrenceSchema>;

export function buildCreateRecurringRulePayload(
  values: CreateRecurringRuleFormValues,
): CreateRecurringRulePayload {
  const payload: CreateRecurringRulePayload = {
    name: values.name.trim(),
    kind: values.kind,
    amount: normalizeMoney(values.amount.trim()),
    currency: values.currency,
    frequency: values.frequency,
    startDate: values.startDate.trim(),
    categoryId: values.categoryId.trim(),
  };

  const endDate = values.endDate.trim();
  if (endDate) {
    payload.endDate = endDate;
  }

  const defaultFundId = values.defaultFundId.trim();
  if (defaultFundId) {
    payload.defaultFundId = defaultFundId;
  }

  const notes = values.notes.trim();
  if (notes) {
    payload.notes = notes;
  }

  return payload;
}

export function buildUpdateRecurringRulePayload(
  original: RecurringRuleView,
  values: UpdateRecurringRuleFormValues,
): UpdateRecurringRulePayload | null {
  const payload: UpdateRecurringRulePayload = {};
  let hasChanges = false;

  const trimmedName = values.name.trim();
  if (trimmedName !== original.name) {
    payload.name = trimmedName;
    hasChanges = true;
  }

  const normalizedAmount = normalizeMoney(values.amount.trim());
  if (normalizedAmount !== normalizeMoney(original.amount)) {
    payload.amount = normalizedAmount;
    hasChanges = true;
  }

  if (values.frequency !== original.frequency) {
    payload.frequency = values.frequency;
    hasChanges = true;
  }

  const trimmedStartDate = values.startDate.trim();
  if (trimmedStartDate !== original.startDate) {
    payload.startDate = trimmedStartDate;
    hasChanges = true;
  }

  const nextEndDate = values.endDate.trim() || null;
  if (nextEndDate !== (original.endDate ?? null)) {
    payload.endDate = nextEndDate;
    hasChanges = true;
  }

  const trimmedCategoryId = values.categoryId.trim();
  if (trimmedCategoryId !== original.categoryId) {
    payload.categoryId = trimmedCategoryId;
    hasChanges = true;
  }

  const nextDefaultFundId = values.defaultFundId.trim() || null;
  if (nextDefaultFundId !== (original.defaultFundId ?? null)) {
    payload.defaultFundId = nextDefaultFundId;
    hasChanges = true;
  }

  const nextNotes = values.notes.trim() || null;
  if (nextNotes !== (original.notes ?? null)) {
    payload.notes = nextNotes;
    hasChanges = true;
  }

  return hasChanges ? payload : null;
}

export function buildPayRecurringOccurrencePayload(
  values: PayRecurringOccurrenceFormValues,
): PayRecurringOccurrencePayload {
  const payload: PayRecurringOccurrencePayload = {
    fundId: values.fundId.trim(),
    amount: normalizeMoney(values.amount.trim()),
    occurredOn: values.occurredOn.trim(),
  };

  const description = values.description.trim();
  if (description) {
    payload.description = description;
  }

  const notes = values.notes.trim();
  if (notes) {
    payload.notes = notes;
  }

  return payload;
}

export function buildPayRecurringFingerprint(
  occurrenceId: string,
  payload: PayRecurringOccurrencePayload,
): string {
  return `PAY_RECURRING:${occurrenceId}:${JSON.stringify(payload)}`;
}
