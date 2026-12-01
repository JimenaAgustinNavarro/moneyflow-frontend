import { getTodayLimaDateString, isValidGregorianDateString } from '@/lib/formatters';
import { isPositiveMoneyString, isValidMoneyString, normalizeMoney } from '@/lib/money';
import type {
  CardCurrencyTotalsView,
  CardCyclePeriodView,
  CardCycleSummaryView,
} from '@/types/cards';
import type { CategoryView } from '@/types/categories';
import type { FundCurrencyCode, FundView } from '@/types/funds';

const HUNDRED = BigInt(100);
const ZERO = BigInt(0);
const TWO = BigInt(2);
const ONE = BigInt(1);
const MS_PER_DAY = 86_400_000;

export const CARD_CURRENCY_ORDER: Record<FundCurrencyCode, number> = {
  PEN: 0,
  USD: 1,
};

function moneyToCentsBigInt(amount: string): bigint {
  const normalized = normalizeMoney(amount);
  const isNegative = normalized.startsWith('-');
  const unsigned = isNegative ? normalized.slice(1) : normalized;
  const [intPart, decPart = '00'] = unsigned.split('.');
  const cents = BigInt(intPart) * HUNDRED + BigInt(decPart);
  return isNegative ? -cents : cents;
}

function centsBigIntToMoney(cents: bigint): string {
  const isNegative = cents < ZERO;
  const absCents = isNegative ? -cents : cents;
  const intPart = absCents / HUNDRED;
  const decPart = (absCents % HUNDRED).toString().padStart(2, '0');
  return `${isNegative ? '-' : ''}${intPart.toString()}.${decPart}`;
}

export function sortCardTotalsByCurrency(
  totals: readonly CardCurrencyTotalsView[],
): CardCurrencyTotalsView[] {
  return [...totals].sort(
    (a, b) => CARD_CURRENCY_ORDER[a.currency] - CARD_CURRENCY_ORDER[b.currency],
  );
}

/**
 * Calcula el porcentaje de utilización de línea de crédito (0..100) usando BigInt puro,
 * sin conversiones a float sobre montos monetarios.
 */
export function calculateCardUtilizationPercent(
  currentDebt: string,
  creditLimit: string,
): number {
  if (!isValidMoneyString(currentDebt) || !isValidMoneyString(creditLimit)) {
    return 0;
  }

  const debtCents = moneyToCentsBigInt(currentDebt);
  const limitCents = moneyToCentsBigInt(creditLimit);

  if (limitCents <= ZERO || debtCents <= ZERO) {
    return 0;
  }

  const rounded = Number((debtCents * HUNDRED + limitCents / TWO) / limitCents);
  return Math.min(100, Math.max(0, rounded));
}

/**
 * Prorratea un monto positivo en N cuotas (1..60) en BigInt puro, distribuyendo
 * los centavos sobrantes (+0.01) equitativamente en las primeras `rem` cuotas.
 */
export function splitInstallmentAmountsBigInt(
  totalAmount: string,
  installmentsCount: number,
): string[] {
  if (!Number.isInteger(installmentsCount) || installmentsCount < 1 || installmentsCount > 60) {
    throw new Error('La cantidad de cuotas debe ser un entero entre 1 y 60.');
  }

  const trimmed = totalAmount.trim();
  if (!isPositiveMoneyString(trimmed)) {
    throw new Error('El monto total debe ser mayor a 0.00.');
  }

  const totalCents = moneyToCentsBigInt(trimmed);
  const countBigInt = BigInt(installmentsCount);

  if (totalCents < countBigInt) {
    throw new Error('El monto debe ser de al menos 0.01 por cada cuota.');
  }

  const baseCents = totalCents / countBigInt;
  const remainderCents = totalCents % countBigInt;

  const amounts: string[] = [];
  for (let i = 0; i < installmentsCount; i += 1) {
    const cents = BigInt(i) < remainderCents ? baseCents + ONE : baseCents;
    amounts.push(centsBigIntToMoney(cents));
  }

  return amounts;
}

function getDaysInGregorianMonth(year: number, month: number): number {
  if (month === 2) {
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return isLeap ? 29 : 28;
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) {
    return 30;
  }
  return 31;
}

function clampDay(year: number, month: number, day: number): number {
  return Math.min(day, getDaysInGregorianMonth(year, month));
}

function formatIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const totalMonths = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = (totalMonths % 12) + 1;
  return { year: nextYear, month: nextMonth };
}

function addDaysToIsoDate(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map((part) => parseInt(part, 10));
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return formatIsoDate(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
}

function buildCyclePeriod(
  closeYear: number,
  closeMonth: number,
  billingCloseDay: number,
  paymentDueDay: number,
): CardCyclePeriodView {
  const closeDay = clampDay(closeYear, closeMonth, billingCloseDay);
  const billingEnd = formatIsoDate(closeYear, closeMonth, closeDay);

  const prev = addMonths(closeYear, closeMonth, -1);
  const prevCloseDay = clampDay(prev.year, prev.month, billingCloseDay);
  const billingStart = addDaysToIsoDate(formatIsoDate(prev.year, prev.month, prevCloseDay), 1);

  const dueMonthRef =
    paymentDueDay > billingCloseDay
      ? { year: closeYear, month: closeMonth }
      : addMonths(closeYear, closeMonth, 1);
  const dueDay = clampDay(dueMonthRef.year, dueMonthRef.month, paymentDueDay);
  const paymentDueDate = formatIsoDate(dueMonthRef.year, dueMonthRef.month, dueDay);

  return { billingStart, billingEnd, paymentDueDate };
}

/**
 * Calcula el ciclo actual, ciclo siguiente y próxima fecha de pago en America/Lima,
 * reflejando de forma determinista las reglas de `card-cycle.util.ts`.
 */
export function calculateCardBillingCycleLima(params: {
  billingCloseDay: number;
  paymentDueDay: number;
  referenceDateLima?: string;
}): CardCycleSummaryView {
  const referenceDateLima = params.referenceDateLima ?? getTodayLimaDateString();
  if (!isValidGregorianDateString(referenceDateLima)) {
    throw new Error(`Fecha de referencia inválida: ${referenceDateLima}`);
  }

  const [refYear, refMonth, refDay] = referenceDateLima
    .split('-')
    .map((part) => parseInt(part, 10));

  const currentMonthCloseDay = clampDay(refYear, refMonth, params.billingCloseDay);
  const currentCloseMonth =
    refDay <= currentMonthCloseDay
      ? { year: refYear, month: refMonth }
      : addMonths(refYear, refMonth, 1);

  const currentCycle = buildCyclePeriod(
    currentCloseMonth.year,
    currentCloseMonth.month,
    params.billingCloseDay,
    params.paymentDueDay,
  );

  const prevCloseMonth = addMonths(currentCloseMonth.year, currentCloseMonth.month, -1);
  const previousCycle = buildCyclePeriod(
    prevCloseMonth.year,
    prevCloseMonth.month,
    params.billingCloseDay,
    params.paymentDueDay,
  );

  const nextCloseMonth = addMonths(currentCloseMonth.year, currentCloseMonth.month, 1);
  const nextCycle = buildCyclePeriod(
    nextCloseMonth.year,
    nextCloseMonth.month,
    params.billingCloseDay,
    params.paymentDueDay,
  );

  const nextPaymentDueDate =
    previousCycle.paymentDueDate >= referenceDateLima
      ? previousCycle.paymentDueDate
      : currentCycle.paymentDueDate;

  return {
    referenceDateLima,
    currentCycle,
    nextCycle,
    nextPaymentDueDate,
  };
}

function parseIsoDateToUtcMs(dateStr: string): number {
  const [year, month, day] = dateStr.split('-').map((part) => parseInt(part, 10));
  return Date.UTC(year, month - 1, day);
}

/**
 * Calcula días calendario restantes hasta `targetDateStr` respecto a `referenceDateLima`
 * (sin desfase UTC).
 */
export function getDaysUntilDateLima(
  targetDateStr: string,
  referenceDateLima: string = getTodayLimaDateString(),
): number {
  if (!isValidGregorianDateString(targetDateStr) || !isValidGregorianDateString(referenceDateLima)) {
    return 0;
  }

  const diffMs = parseIsoDateToUtcMs(targetDateStr) - parseIsoDateToUtcMs(referenceDateLima);
  return Math.round(diffMs / MS_PER_DAY);
}

export function getCardDueProximityLabel(
  dueDateStr: string,
  referenceDateLima: string = getTodayLimaDateString(),
): string {
  const days = getDaysUntilDateLima(dueDateStr, referenceDateLima);
  if (days === 0) {
    return 'Vence hoy';
  }
  if (days === 1) {
    return 'Vence mañana';
  }
  if (days > 1) {
    return `Faltan ${days} días`;
  }
  if (days === -1) {
    return 'Venció ayer';
  }
  return `Venció hace ${Math.abs(days)} días`;
}

export function filterActiveExpenseCategories(
  categories: readonly CategoryView[],
): CategoryView[] {
  return categories.filter((category) => !category.isArchived && category.kind === 'EXPENSE');
}

export function filterCompatibleCardFunds(
  funds: readonly FundView[],
  currency: FundCurrencyCode,
): FundView[] {
  return funds.filter((fund) => !fund.isArchived && fund.currency === currency);
}
