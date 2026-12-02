import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { clampUsagePercentToBarWidth } from '@/lib/budgets-helpers';
import { cn } from '@/lib/utils';
import type { BudgetAlertStatus } from '@/types/budgets';

const STATUS_CONFIG: Record<
  BudgetAlertStatus,
  { label: string; className: string; barClassName: string }
> = {
  OK: {
    label: 'En rango',
    className:
      'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    barClassName: 'bg-emerald-600 dark:bg-emerald-500',
  },
  WARNING: {
    label: 'Cerca del límite',
    className:
      'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    barClassName: 'bg-amber-500',
  },
  EXCEEDED: {
    label: 'Excedido',
    className: 'border-destructive/40 bg-destructive/10 text-destructive',
    barClassName: 'bg-destructive',
  },
};

export function BudgetStatusBadge({
  status,
  className,
}: {
  status: BudgetAlertStatus;
  className?: string;
}): React.JSX.Element {
  const config = STATUS_CONFIG[status];
  return (
    <Badge variant="outline" className={cn(config.className, className)}>
      {config.label}
    </Badge>
  );
}

export interface BudgetProgressBarProps {
  usagePercent: string;
  alertStatus: BudgetAlertStatus;
  categoryName: string;
  className?: string;
}

export function BudgetProgressBar({
  usagePercent,
  alertStatus,
  categoryName,
  className,
}: BudgetProgressBarProps): React.JSX.Element {
  const barWidth = clampUsagePercentToBarWidth(usagePercent);
  const config = STATUS_CONFIG[alertStatus];

  return (
    <div
      role="progressbar"
      aria-label={`Consumo de ${categoryName}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={barWidth}
      className={cn('h-2.5 w-full overflow-hidden rounded-full bg-secondary', className)}
    >
      <div
        className={cn('h-full rounded-full transition-all', config.barClassName)}
        style={{ width: `${barWidth}%` }}
      />
    </div>
  );
}
