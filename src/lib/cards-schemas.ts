import { z } from 'zod';
import { isValidGregorianDateString } from '@/lib/formatters';
import { normalizeOptionalText } from '@/lib/funds-schemas';
import { compareMoney, isPositiveMoneyString, normalizeMoney } from '@/lib/money';
import type {
  CardInstallmentStatusValue,
  CardOperationKindValue,
  CardOperationStatusValue,
  CardView,
  CreateCardPayload,
  RecordCardPaymentPayload,
  RecordCardPurchasePayload,
  UpdateCardPayload,
} from '@/types/cards';
import type { FundCurrencyCode } from '@/types/funds';

export const CARD_NAME_MAX_LENGTH = 100;
export const CARD_ISSUER_MAX_LENGTH = 80;
export const CARD_DESCRIPTION_MAX_LENGTH = 200;
export const CARD_NOTES_MAX_LENGTH = 500;
export const CARD_CYCLE_DAY_MIN = 1;
export const CARD_CYCLE_DAY_MAX = 28;
export const CARD_INSTALLMENTS_MIN = 1;
export const CARD_INSTALLMENTS_MAX = 60;
export const DEFAULT_CARD_PAGE = 1;
export const DEFAULT_CARD_LIMIT = 20;

const POSITIVE_MONEY_REGEX = /^\d{1,12}(\.\d{1,2})?$/;
const MAX_MONEY_AMOUNT = '999999999999.99';
const LAST_FOUR_REGEX = /^[0-9]{4}$/;

export const CARD_CURRENCIES: readonly FundCurrencyCode[] = ['PEN', 'USD'];

export const CARD_CURRENCY_LABELS: Record<FundCurrencyCode, string> = {
  PEN: 'Soles (PEN)',
  USD: 'Dólares (USD)',
};

export const CARD_OPERATION_KINDS: readonly CardOperationKindValue[] = ['PURCHASE', 'PAYMENT'];

export const CARD_OPERATION_KIND_LABELS: Record<CardOperationKindValue, string> = {
  PURCHASE: 'Compra',
  PAYMENT: 'Pago',
};

export const CARD_OPERATION_STATUSES: readonly CardOperationStatusValue[] = ['POSTED', 'VOIDED'];

export const CARD_OPERATION_STATUS_LABELS: Record<CardOperationStatusValue, string> = {
  POSTED: 'Vigente',
  VOIDED: 'Anulada',
};

export const CARD_INSTALLMENT_STATUSES: readonly CardInstallmentStatusValue[] = [
  'SCHEDULED',
  'VOIDED',
];

export const CARD_INSTALLMENT_STATUS_LABELS: Record<CardInstallmentStatusValue, string> = {
  SCHEDULED: 'Programada',
  VOIDED: 'Anulada',
};

function isValidPositiveLimitOrAmount(raw: string): boolean {
  const trimmed = raw.trim();
  if (!POSITIVE_MONEY_REGEX.test(trimmed)) {
    return false;
  }
  if (!isPositiveMoneyString(trimmed)) {
    return false;
  }
  return compareMoney(trimmed, MAX_MONEY_AMOUNT) <= 0;
}

function isValidCycleDayInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return false;
  }
  const day = Number.parseInt(trimmed, 10);
  return day >= CARD_CYCLE_DAY_MIN && day <= CARD_CYCLE_DAY_MAX;
}

const cardNameSchema = z
  .string()
  .refine((val) => val.trim().length >= 1, 'El nombre de la tarjeta es obligatorio.')
  .refine(
    (val) => val.trim().length <= CARD_NAME_MAX_LENGTH,
    `El nombre no puede superar los ${CARD_NAME_MAX_LENGTH} caracteres.`,
  );

const cardIssuerSchema = z
  .string()
  .refine(
    (val) => val.trim().length <= CARD_ISSUER_MAX_LENGTH,
    `La entidad emisora no puede superar los ${CARD_ISSUER_MAX_LENGTH} caracteres.`,
  )
  .optional()
  .default('');

const cardLastFourSchema = z
  .string()
  .refine((val) => {
    const trimmed = val.trim();
    return trimmed.length === 0 || LAST_FOUR_REGEX.test(trimmed);
  }, 'Los últimos 4 dígitos deben contener exactamente 4 números (0-9).')
  .optional()
  .default('');

const cardCreditLimitSchema = z
  .string()
  .refine(
    isValidPositiveLimitOrAmount,
    'Ingresa una línea de crédito válida mayor a 0.00 (máx. 999999999999.99).',
  );

const cardCycleDaySchema = z
  .string()
  .refine(isValidCycleDayInput, 'El día debe ser un entero entre 1 y 28.');

export const createCardSchema = z.object({
  name: cardNameSchema,
  currency: z.enum(['PEN', 'USD'], {
    message: 'Selecciona una moneda válida.',
  }),
  creditLimit: cardCreditLimitSchema,
  billingCloseDay: cardCycleDaySchema,
  paymentDueDay: cardCycleDaySchema,
  issuer: cardIssuerSchema,
  lastFour: cardLastFourSchema,
});

export type CreateCardFormValues = z.input<typeof createCardSchema>;

export function createUpdateCardSchema(currentDebt: string) {
  return z.object({
    name: cardNameSchema,
    creditLimit: cardCreditLimitSchema.refine(
      (val) => compareMoney(normalizeMoney(val.trim()), currentDebt) >= 0,
      'La nueva línea de crédito no puede ser menor a la deuda actual.',
    ),
    billingCloseDay: cardCycleDaySchema,
    paymentDueDay: cardCycleDaySchema,
    issuer: cardIssuerSchema,
    lastFour: cardLastFourSchema,
  });
}

export type UpdateCardFormValues = z.input<ReturnType<typeof createUpdateCardSchema>>;

export function buildCreateCardPayload(values: CreateCardFormValues): CreateCardPayload {
  const payload: CreateCardPayload = {
    name: values.name.trim(),
    currency: values.currency,
    creditLimit: normalizeMoney(values.creditLimit.trim()),
    billingCloseDay: Number.parseInt(values.billingCloseDay.trim(), 10),
    paymentDueDay: Number.parseInt(values.paymentDueDay.trim(), 10),
  };

  const normalizedIssuer = normalizeOptionalText(values.issuer);
  if (normalizedIssuer !== null) {
    payload.issuer = normalizedIssuer;
  }

  const normalizedLastFour = normalizeOptionalText(values.lastFour);
  if (normalizedLastFour !== null) {
    payload.lastFour = normalizedLastFour;
  }

  return payload;
}

export function buildUpdateCardPayload(
  initialCard: Pick<
    CardView,
    'name' | 'creditLimit' | 'billingCloseDay' | 'paymentDueDay' | 'issuer' | 'lastFour'
  >,
  values: UpdateCardFormValues,
): UpdateCardPayload | null {
  const payload: UpdateCardPayload = {};

  const nextName = values.name.trim();
  if (nextName !== initialCard.name.trim()) {
    payload.name = nextName;
  }

  const nextLimit = normalizeMoney(values.creditLimit.trim());
  if (compareMoney(nextLimit, initialCard.creditLimit) !== 0) {
    payload.creditLimit = nextLimit;
  }

  const nextCloseDay = Number.parseInt(values.billingCloseDay.trim(), 10);
  if (nextCloseDay !== initialCard.billingCloseDay) {
    payload.billingCloseDay = nextCloseDay;
  }

  const nextDueDay = Number.parseInt(values.paymentDueDay.trim(), 10);
  if (nextDueDay !== initialCard.paymentDueDay) {
    payload.paymentDueDay = nextDueDay;
  }

  const nextIssuer = normalizeOptionalText(values.issuer);
  const initialIssuer = normalizeOptionalText(initialCard.issuer);
  if (nextIssuer !== initialIssuer) {
    payload.issuer = nextIssuer;
  }

  const nextLastFour = normalizeOptionalText(values.lastFour);
  const initialLastFour = normalizeOptionalText(initialCard.lastFour);
  if (nextLastFour !== initialLastFour) {
    payload.lastFour = nextLastFour;
  }

  return Object.keys(payload).length > 0 ? payload : null;
}

export function validateCardDateRange(fromDate: string, toDate: string): string | null {
  const trimmedFrom = fromDate.trim();
  const trimmedTo = toDate.trim();

  if (trimmedFrom.length > 0 && !isValidGregorianDateString(trimmedFrom)) {
    return 'La fecha inicial debe ser una fecha calendario válida (YYYY-MM-DD).';
  }

  if (trimmedTo.length > 0 && !isValidGregorianDateString(trimmedTo)) {
    return 'La fecha final debe ser una fecha calendario válida (YYYY-MM-DD).';
  }

  if (trimmedFrom.length > 0 && trimmedTo.length > 0 && trimmedFrom > trimmedTo) {
    return 'La fecha inicial debe ser menor o igual a la fecha final.';
  }

  return null;
}

export function createRecordCardPurchaseSchema(availableCredit: string) {
  return z
    .object({
      amount: z
        .string()
        .refine(
          isValidPositiveLimitOrAmount,
          'Ingresa un monto válido mayor a 0.00 (máx. 999999999999.99).',
        )
        .refine(
          (val) => compareMoney(normalizeMoney(val.trim()), availableCredit) <= 0,
          'El monto de la compra supera el crédito disponible de la tarjeta.',
        ),
      categoryId: z.string().trim().min(1, 'Selecciona una categoría de gasto.'),
      description: z
        .string()
        .refine((val) => val.trim().length >= 1, 'La descripción es obligatoria.')
        .refine(
          (val) => val.trim().length <= CARD_DESCRIPTION_MAX_LENGTH,
          `La descripción no puede superar los ${CARD_DESCRIPTION_MAX_LENGTH} caracteres.`,
        ),
      installments: z.string().refine((val) => {
        const trimmed = val.trim();
        if (!/^\d+$/.test(trimmed)) {
          return false;
        }
        const parsed = Number.parseInt(trimmed, 10);
        return parsed >= CARD_INSTALLMENTS_MIN && parsed <= CARD_INSTALLMENTS_MAX;
      }, 'Las cuotas deben ser un entero entre 1 y 60.'),
      occurredOn: z
        .string()
        .refine(
          (val) => isValidGregorianDateString(val.trim()),
          'Ingresa una fecha calendario válida (YYYY-MM-DD).',
        ),
      notes: z
        .string()
        .refine(
          (val) => val.trim().length <= CARD_NOTES_MAX_LENGTH,
          `Las notas no pueden superar los ${CARD_NOTES_MAX_LENGTH} caracteres.`,
        )
        .optional()
        .default(''),
    })
    .superRefine((values, ctx) => {
      if (!isValidPositiveLimitOrAmount(values.amount) || !/^\d+$/.test(values.installments.trim())) {
        return;
      }
      const normalized = normalizeMoney(values.amount.trim());
      const [intPart, decPart = '00'] = normalized.split('.');
      const totalCents = BigInt(intPart) * BigInt(100) + BigInt(decPart);
      const count = BigInt(Number.parseInt(values.installments.trim(), 10));
      if (count >= BigInt(1) && totalCents < count) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['installments'],
          message: 'El monto debe ser de al menos 0.01 por cada cuota.',
        });
      }
    });
}

export type RecordCardPurchaseFormValues = z.input<ReturnType<typeof createRecordCardPurchaseSchema>>;

export function buildRecordCardPurchasePayload(
  values: RecordCardPurchaseFormValues,
): RecordCardPurchasePayload {
  const payload: RecordCardPurchasePayload = {
    amount: normalizeMoney(values.amount.trim()),
    categoryId: values.categoryId.trim(),
    description: values.description.trim(),
    installments: Number.parseInt(values.installments.trim(), 10),
    occurredOn: values.occurredOn.trim(),
  };

  const normalizedNotes = normalizeOptionalText(values.notes);
  if (normalizedNotes !== null) {
    payload.notes = normalizedNotes;
  }

  return payload;
}

export function buildCardPurchaseFingerprint(
  cardId: string,
  payload: RecordCardPurchasePayload,
): string {
  return JSON.stringify({
    cardId,
    amount: payload.amount,
    categoryId: payload.categoryId,
    description: payload.description,
    installments: payload.installments ?? 1,
    occurredOn: payload.occurredOn ?? null,
    notes: payload.notes ?? null,
  });
}

export function createRecordCardPaymentSchema(currentDebt: string) {
  return z.object({
    fundId: z.string().trim().min(1, 'Selecciona un fondo de pago.'),
    amount: z
      .string()
      .refine(
        isValidPositiveLimitOrAmount,
        'Ingresa un monto válido mayor a 0.00 (máx. 999999999999.99).',
      )
      .refine(
        (val) => compareMoney(normalizeMoney(val.trim()), currentDebt) <= 0,
        'El monto del pago supera la deuda actual de la tarjeta.',
      ),
    occurredOn: z
      .string()
      .refine(
        (val) => isValidGregorianDateString(val.trim()),
        'Ingresa una fecha calendario válida (YYYY-MM-DD).',
      ),
    description: z
      .string()
      .refine(
        (val) => val.trim().length <= CARD_DESCRIPTION_MAX_LENGTH,
        `La descripción no puede superar los ${CARD_DESCRIPTION_MAX_LENGTH} caracteres.`,
      )
      .optional()
      .default(''),
    notes: z
      .string()
      .refine(
        (val) => val.trim().length <= CARD_NOTES_MAX_LENGTH,
        `Las notas no pueden superar los ${CARD_NOTES_MAX_LENGTH} caracteres.`,
      )
      .optional()
      .default(''),
  });
}

export type RecordCardPaymentFormValues = z.input<ReturnType<typeof createRecordCardPaymentSchema>>;

export function buildRecordCardPaymentPayload(
  values: RecordCardPaymentFormValues,
): RecordCardPaymentPayload {
  const payload: RecordCardPaymentPayload = {
    fundId: values.fundId.trim(),
    amount: normalizeMoney(values.amount.trim()),
    occurredOn: values.occurredOn.trim(),
  };

  const normalizedDescription = normalizeOptionalText(values.description);
  if (normalizedDescription !== null) {
    payload.description = normalizedDescription;
  }

  const normalizedNotes = normalizeOptionalText(values.notes);
  if (normalizedNotes !== null) {
    payload.notes = normalizedNotes;
  }

  return payload;
}

export function buildCardPaymentFingerprint(
  cardId: string,
  payload: RecordCardPaymentPayload,
): string {
  return JSON.stringify({
    cardId,
    fundId: payload.fundId,
    amount: payload.amount,
    occurredOn: payload.occurredOn ?? null,
    description: payload.description ?? null,
    notes: payload.notes ?? null,
  });
}
