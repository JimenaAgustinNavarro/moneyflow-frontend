import { isValidGregorianDateString } from '@/lib/formatters';
import type { CategoryKind, CategoryView } from '@/types/categories';
import type { FundCurrencyCode, FundView } from '@/types/funds';
import type {
  RecurringCurrencyTotalsView,
  RecurringOccurrenceView,
  RecurringVisualStatus,
} from '@/types/recurring';

export type OccurrenceChipFilter = 'ALL' | RecurringVisualStatus;

export interface OccurrenceChipCounts {
  ALL: number;
  OVERDUE: number;
  PENDING: number;
  PAID: number;
  SKIPPED: number;
}

const CURRENCY_ORDER: Record<FundCurrencyCode, number> = {
  PEN: 0,
  USD: 1,
};

export const RECURRING_KIND_LABELS: Record<CategoryKind, string> = {
  INCOME: 'Ingreso',
  EXPENSE: 'Gasto',
};

export const RECURRING_CURRENCY_LABELS: Record<FundCurrencyCode, string> = {
  PEN: 'Soles (PEN)',
  USD: 'Dólares (USD)',
};

export const RECURRING_VISUAL_STATUS_LABELS: Record<RecurringVisualStatus, string> = {
  OVERDUE: 'Vencida',
  PENDING: 'Pendiente',
  PAID: 'Pagada',
  SKIPPED: 'Omitida',
};

export function getOccurrenceVisualStatus(
  occurrence: Pick<RecurringOccurrenceView, 'status' | 'isOverdue'>,
): RecurringVisualStatus {
  if (occurrence.status === 'PENDING' && occurrence.isOverdue) {
    return 'OVERDUE';
  }
  return occurrence.status;
}

export function countOccurrencesByChip(
  occurrences: readonly RecurringOccurrenceView[],
): OccurrenceChipCounts {
  const counts: OccurrenceChipCounts = {
    ALL: occurrences.length,
    OVERDUE: 0,
    PENDING: 0,
    PAID: 0,
    SKIPPED: 0,
  };

  for (const occ of occurrences) {
    const visualStatus = getOccurrenceVisualStatus(occ);
    counts[visualStatus] += 1;
  }

  return counts;
}

export function filterOccurrencesByChip(
  occurrences: readonly RecurringOccurrenceView[],
  chip: OccurrenceChipFilter,
): RecurringOccurrenceView[] {
  if (chip === 'ALL') {
    return [...occurrences];
  }

  return occurrences.filter((occ) => getOccurrenceVisualStatus(occ) === chip);
}

export function sortCurrencyTotals(
  totals: readonly RecurringCurrencyTotalsView[],
): RecurringCurrencyTotalsView[] {
  return [...totals].sort((a, b) => CURRENCY_ORDER[a.currency] - CURRENCY_ORDER[b.currency]);
}

function parseDateToUtcMs(dateStr: string): number {
  const [year, month, day] = dateStr.split('-').map((part) => parseInt(part, 10));
  return Date.UTC(year, month - 1, day);
}

export function computeCalendarDayDiff(targetDate: string, referenceDate: string): number {
  if (!isValidGregorianDateString(targetDate) || !isValidGregorianDateString(referenceDate)) {
    return 0;
  }

  const diffMs = parseDateToUtcMs(targetDate) - parseDateToUtcMs(referenceDate);
  return Math.round(diffMs / 86_400_000);
}

export function getRelativeDueLabel(scheduledDate: string, todayDate: string): string {
  const diffDays = computeCalendarDayDiff(scheduledDate, todayDate);

  if (diffDays === 0) {
    return 'HOY';
  }
  if (diffDays === 1) {
    return 'Mañana';
  }
  if (diffDays > 1) {
    return `En ${diffDays} días`;
  }
  if (diffDays === -1) {
    return 'Venció ayer';
  }
  return `Venció hace ${Math.abs(diffDays)} días`;
}

export function extractAnchorDayFromDate(dateStr: string): number | null {
  if (!isValidGregorianDateString(dateStr)) {
    return null;
  }
  const day = parseInt(dateStr.slice(8, 10), 10);
  return Number.isNaN(day) ? null : day;
}

export function filterCompatibleCategories(
  categories: readonly CategoryView[],
  kind: CategoryKind,
  preservedCategoryId?: string | null,
): CategoryView[] {
  return categories.filter((category) => {
    if (category.kind !== kind) {
      return false;
    }
    if (!category.isArchived) {
      return true;
    }
    return Boolean(preservedCategoryId && category.id === preservedCategoryId);
  });
}

export function filterCompatibleFunds(
  funds: readonly FundView[],
  currency: FundCurrencyCode,
  preservedFundId?: string | null,
): FundView[] {
  return funds.filter((fund) => {
    if (fund.currency !== currency) {
      return false;
    }
    if (!fund.isArchived) {
      return true;
    }
    return Boolean(preservedFundId && fund.id === preservedFundId);
  });
}

export function resolveDefaultFundForOccurrence(
  funds: readonly FundView[],
  currency: FundCurrencyCode,
  defaultFundId: string | null,
): string {
  const compatible = filterCompatibleFunds(funds, currency);
  if (compatible.length === 0) {
    return '';
  }

  if (defaultFundId) {
    const matched = compatible.find((fund) => fund.id === defaultFundId);
    if (matched) {
      return matched.id;
    }
  }

  return compatible[0].id;
}

export function selectUpcomingWidgetOccurrences(
  occurrences: readonly RecurringOccurrenceView[],
  limit: number = 5,
): RecurringOccurrenceView[] {
  return [...occurrences]
    .filter((occ) => occ.status === 'PENDING')
    .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
    .slice(0, limit);
}
