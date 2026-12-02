import * as React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { clampGoalProgressToBarWidth } from '@/lib/goals-helpers';
import { cn } from '@/lib/utils';
import type { GoalStatus } from '@/types/goals';

const STATUS_CONFIG: Record<
  GoalStatus,
  { label: string; badgeClassName: string; barClassName: string }
> = {
  ACTIVE: {
    label: 'Activa',
    badgeClassName: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    barClassName: 'bg-primary',
  },
  COMPLETED: {
    label: 'Completada',
    badgeClassName:
      'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    barClassName: 'bg-emerald-600 dark:bg-emerald-500',
  },
  ARCHIVED: {
    label: 'Archivada',
    badgeClassName: 'border-border bg-secondary text-muted-foreground',
    barClassName: 'bg-muted-foreground/60',
  },
};

export function GoalStatusBadge({
  status,
  className,
}: {
  status: GoalStatus;
  className?: string;
}): React.JSX.Element {
  const config = STATUS_CONFIG[status];
  return (
    <Badge variant="outline" className={cn(config.badgeClassName, className)}>
      {config.label}
    </Badge>
  );
}

export function GoalOverdueBadge({ className }: { className?: string }): React.JSX.Element {
  return (
    <Badge
      variant="outline"
      className={cn('gap-1 border-destructive/40 bg-destructive/10 text-destructive', className)}
    >
      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
      <span>Vencida</span>
    </Badge>
  );
}

export interface GoalProgressBarProps {
  progressPercent: string;
  status: GoalStatus;
  isOverdue?: boolean;
  goalName: string;
  className?: string;
}

export function GoalProgressBar({
  progressPercent,
  status,
  isOverdue = false,
  goalName,
  className,
}: GoalProgressBarProps): React.JSX.Element {
  const barWidth = clampGoalProgressToBarWidth(progressPercent);
  const barClassName =
    isOverdue && status === 'ACTIVE'
      ? 'bg-destructive'
      : barWidth >= 100 && status === 'ACTIVE'
        ? 'bg-emerald-600 dark:bg-emerald-500'
        : STATUS_CONFIG[status].barClassName;

  return (
    <div
      role="progressbar"
      aria-label={`Progreso de ${goalName}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={barWidth}
      className={cn('h-2.5 w-full overflow-hidden rounded-full bg-secondary', className)}
    >
      <div
        className={cn('h-full rounded-full transition-all', barClassName)}
        style={{ width: `${barWidth}%` }}
      />
    </div>
  );
}
