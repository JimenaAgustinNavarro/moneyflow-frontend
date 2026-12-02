import { isValidMoneyString } from '@/lib/money';
import type { FundCurrencyCode, FundView } from '@/types/funds';
import type { GoalCurrencyTotalsView, GoalView } from '@/types/goals';

const CURRENCY_RANK: Record<FundCurrencyCode, number> = {
  PEN: 0,
  USD: 1,
};

const HUNDRED = BigInt(100);
const ZERO = BigInt(0);
const TEN_THOUSAND = BigInt(10000);

function parsePercentToBasisPoints(progressPercent: string): bigint {
  const trimmed = progressPercent.trim();
  if (!isValidMoneyString(trimmed)) {
    return ZERO;
  }

  const isNegative = trimmed.startsWith('-');
  const rawBody = isNegative ? trimmed.slice(1) : trimmed;
  const [intPart, rawDec = '00'] = rawBody.split('.');
  const decPart = rawDec.length === 1 ? `${rawDec}0` : rawDec;
  const basisPoints = BigInt(intPart) * HUNDRED + BigInt(decPart);

  return isNegative ? -basisPoints : basisPoints;
}

function compareGoalPercentDesc(a: string, b: string): number {
  const bpA = parsePercentToBasisPoints(a);
  const bpB = parsePercentToBasisPoints(b);
  if (bpB > bpA) return 1;
  if (bpB < bpA) return -1;
  return 0;
}

/**
 * Ordena los totales por moneda colocando PEN antes que USD usando rango explícito.
 */
export function sortGoalTotalsByCurrency(
  totals: readonly GoalCurrencyTotalsView[],
): GoalCurrencyTotalsView[] {
  return [...totals].sort(
    (a, b) => CURRENCY_RANK[a.currency] - CURRENCY_RANK[b.currency],
  );
}

/**
 * Limita el ancho visual de la barra de progreso al rango [0, 100] usando aritmética BigInt
 * en centésimas de porcentaje (100.00% = 10000n), sin punto flotante en las comparaciones.
 */
export function clampGoalProgressToBarWidth(progressPercent: string): number {
  const basisPoints = parsePercentToBasisPoints(progressPercent);
  if (basisPoints <= ZERO) {
    return 0;
  }
  if (basisPoints >= TEN_THOUSAND) {
    return 100;
  }

  const integerPart = Number(basisPoints / HUNDRED);
  const fractionalPart = Number(basisPoints % HUNDRED);
  return integerPart + fractionalPart / 100;
}

/**
 * Selecciona y prioriza metas activas para el widget del dashboard:
 * 1) Vencidas (`isOverdue`) primero
 * 2) Fecha objetivo más cercana (`YYYY-MM-DD` ascendente; sin fecha al final)
 * 3) Mayor `progressPercent` (comparación estricta en `BigInt`)
 * 4) Moneda (`PEN` antes que `USD`) y nombre alfabético
 */
export function selectDashboardSavingsGoals(
  goals: readonly GoalView[],
  maxItems = 4,
): GoalView[] {
  return goals
    .filter((goal) => goal.status === 'ACTIVE')
    .sort((a, b) => {
      if (a.isOverdue !== b.isOverdue) {
        return a.isOverdue ? -1 : 1;
      }

      if (a.targetDate !== b.targetDate) {
        if (a.targetDate === null) return 1;
        if (b.targetDate === null) return -1;
        return a.targetDate.localeCompare(b.targetDate);
      }

      const percentDiff = compareGoalPercentDesc(a.progressPercent, b.progressPercent);
      if (percentDiff !== 0) {
        return percentDiff;
      }

      const currencyDiff = CURRENCY_RANK[a.currency] - CURRENCY_RANK[b.currency];
      if (currencyDiff !== 0) {
        return currencyDiff;
      }

      return a.name.localeCompare(b.name, 'es');
    })
    .slice(0, maxItems);
}

/**
 * Filtra los fondos activos que aún no tienen una meta `ACTIVE` vinculada.
 */
export function getAvailableFundsForNewGoal(
  funds: readonly FundView[],
  activeGoalFundIds: ReadonlySet<string>,
): FundView[] {
  return funds
    .filter((fund) => !fund.isArchived && !activeGoalFundIds.has(fund.id))
    .sort((a, b) => {
      const currencyDiff = CURRENCY_RANK[a.currency] - CURRENCY_RANK[b.currency];
      if (currencyDiff !== 0) {
        return currencyDiff;
      }
      return a.name.localeCompare(b.name, 'es');
    });
}
