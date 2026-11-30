'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CalendarClock, Loader2 } from 'lucide-react';
import { OccurrenceStatusBadge } from '@/components/recurring/recurring-badges';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getApiErrorMessage } from '@/lib/api-error-messages';
import { formatDate, getTodayLimaDateString } from '@/lib/formatters';
import { formatCurrency } from '@/lib/money';
import { recurringApi } from '@/lib/recurring-api';
import {
  getOccurrenceVisualStatus,
  getRelativeDueLabel,
  selectUpcomingWidgetOccurrences,
  sortCurrencyTotals,
} from '@/lib/recurring-helpers';
import { cn } from '@/lib/utils';
import type { ListRecurringOccurrencesResponse } from '@/types/recurring';

export function UpcomingRecurringWidget(): React.JSX.Element {
  const [data, setData] = React.useState<ListRecurringOccurrencesResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const requestIdRef = React.useRef(0);

  const todayLima = getTodayLimaDateString();

  const loadUpcoming = React.useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);

    try {
      const response = await recurringApi.listOccurrences({ status: 'PENDING' });
      if (requestId !== requestIdRef.current) {
        return;
      }
      setData(response);
    } catch (err) {
      if (requestId !== requestIdRef.current) {
        return;
      }
      setError(getApiErrorMessage(err, 'No se pudieron cargar los próximos vencimientos.'));
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  React.useEffect(() => {
    void loadUpcoming();
  }, [loadUpcoming]);

  const upcomingItems = React.useMemo(
    () => (data ? selectUpcomingWidgetOccurrences(data.occurrences, 5) : []),
    [data],
  );

  const sortedTotals = React.useMemo(
    () => (data ? sortCurrencyTotals(data.totalsByCurrency) : []),
    [data],
  );

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Próximos vencimientos</span>
          </CardTitle>
          <CardDescription>Compromisos pendientes en los próximos 60 días</CardDescription>
        </div>

        <Link
          href="/recurring"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <span>Ver todos</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </CardHeader>

      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-6 text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            <span>Cargando vencimientos...</span>
          </div>
        ) : error ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="flex items-center justify-between gap-2">
              <span className="text-xs">{error}</span>
              <Button type="button" variant="outline" size="sm" onClick={() => void loadUpcoming()}>
                Reintentar
              </Button>
            </AlertDescription>
          </Alert>
        ) : upcomingItems.length === 0 ? (
          <div className="space-y-2 py-4 text-center">
            <p className="text-sm text-muted-foreground">
              No tienes obligaciones recurrentes pendientes.
            </p>
            <Link
              href="/recurring"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>Configurar reglas recurrentes</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <>
            {sortedTotals.length > 0 ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-border bg-secondary/40 px-3 py-2 text-xs">
                {sortedTotals.map((t) => (
                  <span key={t.currency} className="text-muted-foreground">
                    <strong className="text-foreground">{t.currency}:</strong>{' '}
                    -{formatCurrency(t.pendingExpense, t.currency)} / +
                    {formatCurrency(t.pendingIncome, t.currency)}
                  </span>
                ))}
              </div>
            ) : null}

            <div className="divide-y divide-border">
              {upcomingItems.map((occ) => {
                const visualStatus = getOccurrenceVisualStatus(occ);
                const relativeLabel = getRelativeDueLabel(occ.scheduledDate, todayLima);
                const isToday = relativeLabel === 'HOY';

                return (
                  <div
                    key={occ.id}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium text-foreground">
                          {occ.ruleName}
                        </span>
                        <OccurrenceStatusBadge occurrence={occ} />
                      </div>
                      <p
                        className={cn(
                          'text-xs',
                          visualStatus === 'OVERDUE'
                            ? 'font-medium text-destructive'
                            : isToday
                              ? 'font-medium text-amber-600 dark:text-amber-400'
                              : 'text-muted-foreground',
                        )}
                      >
                        {formatDate(occ.scheduledDate)} · {relativeLabel}
                      </p>
                    </div>

                    <span
                      className={cn(
                        'shrink-0 text-sm font-semibold',
                        occ.kind === 'INCOME' ? 'text-income' : 'text-foreground',
                      )}
                    >
                      {occ.kind === 'INCOME' ? '+' : '-'}
                      {formatCurrency(occ.expectedAmount, occ.currency)}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
