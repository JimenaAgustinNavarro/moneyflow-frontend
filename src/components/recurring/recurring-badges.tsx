import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Archive,
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  Clock,
  PauseCircle,
  PlayCircle,
  RotateCcw,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { formatDateTime } from '@/lib/formatters';
import {
  getOccurrenceVisualStatus,
  RECURRING_KIND_LABELS,
  RECURRING_VISUAL_STATUS_LABELS,
} from '@/lib/recurring-helpers';
import { RECURRING_FREQUENCY_LABELS } from '@/lib/recurring-schemas';
import type { CategoryKind } from '@/types/categories';
import type {
  RecurringFrequencyValue,
  RecurringOccurrenceView,
  RecurringVisualStatus,
} from '@/types/recurring';

const VISUAL_STATUS_STYLES: Record<RecurringVisualStatus, string> = {
  OVERDUE: 'border-destructive/40 bg-destructive/15 text-destructive',
  PENDING: 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300',
  PAID: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  SKIPPED: 'border-border bg-secondary text-muted-foreground',
};

const VISUAL_STATUS_ICONS: Record<
  RecurringVisualStatus,
  React.ComponentType<{ className?: string }>
> = {
  OVERDUE: AlertTriangle,
  PENDING: Clock,
  PAID: CheckCircle2,
  SKIPPED: Ban,
};

const KIND_STYLES: Record<CategoryKind, string> = {
  INCOME: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  EXPENSE: 'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300',
};

const KIND_ICONS: Record<CategoryKind, React.ComponentType<{ className?: string }>> = {
  INCOME: ArrowDownLeft,
  EXPENSE: ArrowUpRight,
};

export function OccurrenceStatusBadge({
  occurrence,
}: {
  occurrence: Pick<RecurringOccurrenceView, 'status' | 'isOverdue'>;
}): React.JSX.Element {
  const visualStatus = getOccurrenceVisualStatus(occurrence);
  const Icon = VISUAL_STATUS_ICONS[visualStatus];

  return (
    <Badge variant="outline" className={`gap-1 ${VISUAL_STATUS_STYLES[visualStatus]}`}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      <span>{RECURRING_VISUAL_STATUS_LABELS[visualStatus]}</span>
    </Badge>
  );
}

export function RecurringKindBadge({ kind }: { kind: CategoryKind }): React.JSX.Element {
  const Icon = KIND_ICONS[kind];
  return (
    <Badge variant="outline" className={`gap-1 ${KIND_STYLES[kind]}`}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      <span>{RECURRING_KIND_LABELS[kind]}</span>
    </Badge>
  );
}

export function RecurringFrequencyBadge({
  frequency,
}: {
  frequency: RecurringFrequencyValue;
}): React.JSX.Element {
  return (
    <Badge variant="secondary" className="font-normal">
      {RECURRING_FREQUENCY_LABELS[frequency]}
    </Badge>
  );
}

export function RecurringRuleStateBadge({
  isActive,
  isArchived,
}: {
  isActive: boolean;
  isArchived: boolean;
}): React.JSX.Element {
  if (isArchived) {
    return (
      <Badge variant="outline" className="gap-1 border-border bg-secondary text-muted-foreground">
        <Archive className="h-3 w-3" aria-hidden="true" />
        <span>Archivada</span>
      </Badge>
    );
  }

  if (isActive) {
    return (
      <Badge
        variant="outline"
        className="gap-1 border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
      >
        <PlayCircle className="h-3 w-3" aria-hidden="true" />
        <span>Activa</span>
      </Badge>
    );
  }

  return (
    <Badge
      variant="outline"
      className="gap-1 border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300"
    >
      <PauseCircle className="h-3 w-3" aria-hidden="true" />
      <span>Pausada</span>
    </Badge>
  );
}

export function PreviouslyVoidedBadge({
  lastVoidedTransactionId,
  lastVoidedAt,
}: {
  lastVoidedTransactionId: string | null;
  lastVoidedAt: string | null;
}): React.JSX.Element | null {
  if (!lastVoidedTransactionId) {
    return null;
  }

  const label = lastVoidedAt
    ? `Previamente anulado (${formatDateTime(lastVoidedAt)})`
    : 'Previamente anulado';

  return (
    <Link
      href={`/transactions/${encodeURIComponent(lastVoidedTransactionId)}`}
      className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
      title={label}
    >
      <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </Link>
  );
}
