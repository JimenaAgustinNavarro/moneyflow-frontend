import { formatMonthLabelEs } from '@/lib/dashboard-utils';
import { compareMoney, isValidMoneyString } from '@/lib/money';
import type {
  BudgetAlertStatus,
  BudgetCurrencyTotalsView,
  BudgetView,
  CopyBudgetsResponse,
} from '@/types/budgets';
import type { FundCurrencyCode } from '@/types/funds';

const CURRENCY_RANK: Record<FundCurrencyCode, number> = {
  PEN: 0,
  USD: 1,
};

const ALERT_STATUS_RANK: Record<BudgetAlertStatus, number> = {
  EXCEEDED: 0,
  WARNING: 1,
  OK: 2,
};

const HUNDRED = BigInt(100);
const ZERO = BigInt(0);
const TEN_THOUSAND = BigInt(10000);

function parsePercentToBasisPoints(usagePercent: string): bigint {
  const trimmed = usagePercent.trim();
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

/**
 * Ordena los totales por moneda colocando PEN antes que USD usando rango explícito.
 */
export function sortBudgetTotalsByCurrency(
  totals: readonly BudgetCurrencyTotalsView[],
): BudgetCurrencyTotalsView[] {
  return [...totals].sort(
    (a, b) => CURRENCY_RANK[a.currency] - CURRENCY_RANK[b.currency],
  );
}

/**
 * Limita el ancho visual de la barra de progreso al rango [0, 100] usando aritmética BigInt
 * en centésimas de porcentaje (100.00% = 10000n), sin punto flotante en las comparaciones.
 */
export function clampUsagePercentToBarWidth(usagePercent: string): number {
  const basisPoints = parsePercentToBasisPoints(usagePercent);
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
 * Selecciona y prioriza alertas activas (`EXCEEDED` antes que `WARNING`) para el dashboard,
 * ordenando por `usagePercent` descendente en BigInt y luego por moneda (`PEN` antes que `USD`).
 */
export function selectDashboardBudgetAlerts(
  budgets: readonly BudgetView[],
  maxItems = 5,
): BudgetView[] {
  return budgets
    .filter((budget) => budget.alertStatus === 'EXCEEDED' || budget.alertStatus === 'WARNING')
    .sort((a, b) => {
      const rankDiff = ALERT_STATUS_RANK[a.alertStatus] - ALERT_STATUS_RANK[b.alertStatus];
      if (rankDiff !== 0) {
        return rankDiff;
      }

      const usageComparison = compareMoney(b.usagePercent, a.usagePercent);
      if (usageComparison !== 0) {
        return usageComparison;
      }

      const currencyDiff = CURRENCY_RANK[a.currency] - CURRENCY_RANK[b.currency];
      if (currencyDiff !== 0) {
        return currencyDiff;
      }

      return a.categoryName.localeCompare(b.categoryName, 'es');
    })
    .slice(0, maxItems);
}

/**
 * Construye un mensaje claro en español para el resultado de copiar presupuestos del mes anterior.
 */
export function formatCopyBudgetsFeedback(result: CopyBudgetsResponse): string {
  const sourceLabel = formatMonthLabelEs(result.sourceYearMonth);
  const targetLabel = formatMonthLabelEs(result.targetYearMonth);

  const parts: string[] = [
    result.createdCount === 1
      ? `Se copió 1 presupuesto de ${sourceLabel} a ${targetLabel}.`
      : `Se copiaron ${result.createdCount} presupuestos de ${sourceLabel} a ${targetLabel}.`,
  ];

  const skippedDetails: string[] = [];
  if (result.skippedExistingCount > 0) {
    skippedDetails.push(
      result.skippedExistingCount === 1
        ? '1 omitido por ya existir'
        : `${result.skippedExistingCount} omitidos por ya existir`,
    );
  }
  if (result.skippedInactiveCategoryCount > 0) {
    skippedDetails.push(
      result.skippedInactiveCategoryCount === 1
        ? '1 omitido por categoría archivada'
        : `${result.skippedInactiveCategoryCount} omitidos por categoría archivada`,
    );
  }

  if (skippedDetails.length > 0) {
    parts.push(`(${skippedDetails.join(', ')}).`);
  }

  return parts.join(' ');
}
