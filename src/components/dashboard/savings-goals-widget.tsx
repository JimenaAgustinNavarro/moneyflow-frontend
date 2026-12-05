'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, Calendar, Loader2, Target } from 'lucide-react';
import { FundIcon } from '@/components/funds/fund-icon';
import { GoalOverdueBadge, GoalProgressBar } from '@/components/goals/goal-badges';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getApiErrorMessage } from '@/lib/api-error-messages';
import { formatDate } from '@/lib/formatters';
import { goalsApi } from '@/lib/goals-api';
import {
  selectDashboardSavingsGoals,
  sortGoalTotalsByCurrency,
} from '@/lib/goals-helpers';
import { formatCurrency } from '@/lib/money';
import type { ListGoalsResponse } from '@/types/goals';

const MAX_WIDGET_GOALS = 4;

export function SavingsGoalsWidget(): React.JSX.Element {
  const [data, setData] = React.useState<ListGoalsResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);
  const requestIdRef = React.useRef<number>(0);

  const loadGoals = React.useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);

    try {
      const response = await goalsApi.list({ status: 'ACTIVE' });
      if (requestId !== requestIdRef.current) {
        return;
      }
      setData(response);
    } catch (err) {
      if (requestId !== requestIdRef.current) {
        return;
      }
      setError(
        getApiErrorMessage(err, 'No se pudieron cargar las metas de ahorro.', {
          domain: 'goals',
        }),
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  React.useEffect(() => {
    void loadGoals();
  }, [loadGoals]);

  const highlightedGoals = React.useMemo(
    () => (data ? selectDashboardSavingsGoals(data.goals, MAX_WIDGET_GOALS) : []),
    [data],
  );

  const sortedTotals = React.useMemo(
    () => (data ? sortGoalTotalsByCurrency(data.totalsByCurrency) : []),
    [data],
  );

  return (
    <Card data-testid="savings-goals-widget">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Target className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Metas de ahorro</span>
          </CardTitle>
          <CardDescription>Avance de objetivos activos</CardDescription>
        </div>

        <Link
          href="/goals"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <span>Ver metas</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </CardHeader>

      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-6 text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Cargando metas...</span>
          </div>
        ) : error ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            <AlertDescription className="flex items-center justify-between gap-2">
              <span className="text-xs">{error}</span>
              <Button type="button" variant="outline" size="sm" onClick={() => void loadGoals()}>
                Reintentar
              </Button>
            </AlertDescription>
          </Alert>
        ) : highlightedGoals.length === 0 ? (
          <div className="space-y-2 py-4 text-center">
            <p className="text-sm text-muted-foreground">
              No tienes metas de ahorro activas en este momento.
            </p>
            <Link
              href="/goals"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>Crear meta de ahorro</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <>
            {sortedTotals.length > 0 ? (
              <div
                className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-border bg-secondary/40 px-3 py-2 text-xs"
                data-testid="savings-goals-widget-totals"
              >
                {sortedTotals.map((total) => (
                  <span key={total.currency} className="text-muted-foreground">
                    <strong className="text-foreground">{total.currency}:</strong>{' '}
                    <strong className="tabular-nums text-foreground">
                      {formatCurrency(total.totalCurrent, total.currency)}
                    </strong>{' '}
                    /{' '}
                    <strong className="tabular-nums text-foreground">
                      {formatCurrency(total.totalTarget, total.currency)}
                    </strong>{' '}
                    ({total.progressPercent}%)
                  </span>
                ))}
              </div>
            ) : null}

            <div className="divide-y divide-border">
              {highlightedGoals.map((goal) => (
                <div key={goal.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-secondary/50 text-foreground"
                        style={
                          goal.fundColor
                            ? { borderColor: goal.fundColor, color: goal.fundColor }
                            : undefined
                        }
                      >
                        <FundIcon icon={goal.fundIcon} type={goal.fundType} className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-medium text-foreground">
                            {goal.name}
                          </span>
                          <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                            {goal.currency}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          <span className="tabular-nums font-medium text-foreground">
                            {formatCurrency(goal.currentAmount, goal.currency)}
                          </span>{' '}
                          de{' '}
                          <span className="tabular-nums">
                            {formatCurrency(goal.targetAmount, goal.currency)}
                          </span>{' '}
                          · {goal.progressPercent}%
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {goal.isOverdue ? <GoalOverdueBadge /> : null}
                      {goal.targetDate ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Calendar className="h-3 w-3" aria-hidden="true" />
                          <span>{formatDate(goal.targetDate)}</span>
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <GoalProgressBar
                    progressPercent={goal.progressPercent}
                    status={goal.status}
                    isOverdue={goal.isOverdue}
                    goalName={goal.name}
                  />
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
