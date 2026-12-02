'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, PiggyBank } from 'lucide-react';
import { BudgetProgressBar, BudgetStatusBadge } from '@/components/budgets/budget-badges';
import { CategoryIconBadge } from '@/components/categories/category-icon';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getApiErrorMessage } from '@/lib/api-error-messages';
import { budgetsApi } from '@/lib/budgets-api';
import {
  selectDashboardBudgetAlerts,
  sortBudgetTotalsByCurrency,
} from '@/lib/budgets-helpers';
import { formatMonthLabelEs } from '@/lib/dashboard-utils';
import { getCurrentLimaMonthString } from '@/lib/formatters';
import { formatCurrency } from '@/lib/money';
import type { ListBudgetsResponse } from '@/types/budgets';

const MAX_WIDGET_ALERTS = 5;

export function BudgetAlertsWidget(): React.JSX.Element {
  const currentLimaMonth = React.useMemo(() => getCurrentLimaMonthString(), []);

  const [data, setData] = React.useState<ListBudgetsResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);
  const requestIdRef = React.useRef<number>(0);

  const loadBudgets = React.useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);

    try {
      const response = await budgetsApi.list({ yearMonth: currentLimaMonth });
      if (requestId !== requestIdRef.current) {
        return;
      }
      setData(response);
    } catch (err) {
      if (requestId !== requestIdRef.current) {
        return;
      }
      setError(
        getApiErrorMessage(err, 'No se pudieron cargar las alertas de presupuestos.', {
          domain: 'budgets',
        }),
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [currentLimaMonth]);

  React.useEffect(() => {
    void loadBudgets();
  }, [loadBudgets]);

  const alertItems = React.useMemo(
    () => (data ? selectDashboardBudgetAlerts(data.budgets, MAX_WIDGET_ALERTS) : []),
    [data],
  );

  const sortedTotals = React.useMemo(
    () => (data ? sortBudgetTotalsByCurrency(data.totalsByCurrency) : []),
    [data],
  );

  const budgetsCount = data?.budgets.length ?? 0;
  const monthLabel = formatMonthLabelEs(currentLimaMonth);

  return (
    <Card data-testid="budget-alerts-widget">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <PiggyBank className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Alertas de presupuestos</span>
          </CardTitle>
          <CardDescription>Control mensual de {monthLabel} (America/Lima)</CardDescription>
        </div>

        <Link
          href="/budgets"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <span>Ver presupuestos</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </CardHeader>

      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-6 text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Cargando presupuestos...</span>
          </div>
        ) : error ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            <AlertDescription className="flex items-center justify-between gap-2">
              <span className="text-xs">{error}</span>
              <Button type="button" variant="outline" size="sm" onClick={() => void loadBudgets()}>
                Reintentar
              </Button>
            </AlertDescription>
          </Alert>
        ) : budgetsCount === 0 ? (
          <div className="space-y-2 py-4 text-center">
            <p className="text-sm text-muted-foreground">
              No tienes presupuestos configurados para {monthLabel}.
            </p>
            <Link
              href="/budgets"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>Configurar presupuestos</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : alertItems.length === 0 ? (
          <div className="space-y-3" data-testid="budget-alerts-all-ok">
            <div className="flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Todos tus presupuestos ({budgetsCount}) están dentro del rango esperado.
              </span>
            </div>

            {sortedTotals.length > 0 ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-border bg-secondary/40 px-3 py-2 text-xs">
                {sortedTotals.map((total) => (
                  <span key={total.currency} className="text-muted-foreground">
                    <strong className="text-foreground">{total.currency}:</strong> Gastado{' '}
                    <strong className="tabular-nums text-foreground">
                      {formatCurrency(total.totalSpent, total.currency)}
                    </strong>{' '}
                    de{' '}
                    <strong className="tabular-nums text-foreground">
                      {formatCurrency(total.totalBudgeted, total.currency)}
                    </strong>{' '}
                    ({total.usagePercent}%)
                  </span>
                ))}
              </div>
            ) : null}

            <div className="text-right">
              <Link
                href="/budgets"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span>Ver detalle mensual</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          <>
            {sortedTotals.length > 0 ? (
              <div
                className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-border bg-secondary/40 px-3 py-2 text-xs"
                data-testid="budget-alerts-widget-totals"
              >
                {sortedTotals.map((total) => (
                  <span key={total.currency} className="text-muted-foreground">
                    <strong className="text-foreground">{total.currency}:</strong>{' '}
                    <strong className="tabular-nums text-foreground">
                      {formatCurrency(total.totalSpent, total.currency)}
                    </strong>{' '}
                    /{' '}
                    <strong className="tabular-nums text-foreground">
                      {formatCurrency(total.totalBudgeted, total.currency)}
                    </strong>
                  </span>
                ))}
              </div>
            ) : null}

            <div className="divide-y divide-border">
              {alertItems.map((budget) => (
                <div key={budget.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <CategoryIconBadge
                        iconName={budget.categoryIcon}
                        colorHex={budget.categoryColor}
                        size="sm"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-medium text-foreground">
                            {budget.categoryName}
                          </span>
                          <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                            {budget.currency}
                          </Badge>
                          {budget.categoryIsArchived ? (
                            <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                              Archivada
                            </Badge>
                          ) : null}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          <span className="tabular-nums font-medium text-foreground">
                            {formatCurrency(budget.spentAmount, budget.currency)}
                          </span>{' '}
                          de{' '}
                          <span className="tabular-nums">
                            {formatCurrency(budget.amount, budget.currency)}
                          </span>{' '}
                          · {budget.usagePercent}%
                        </p>
                      </div>
                    </div>

                    <BudgetStatusBadge status={budget.alertStatus} />
                  </div>

                  <BudgetProgressBar
                    usagePercent={budget.usagePercent}
                    alertStatus={budget.alertStatus}
                    categoryName={budget.categoryName}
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
