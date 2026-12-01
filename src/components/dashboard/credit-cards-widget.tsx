'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CreditCard, Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getApiErrorMessage } from '@/lib/api-error-messages';
import { cardsApi } from '@/lib/cards-api';
import {
  calculateCardBillingCycleLima,
  calculateCardUtilizationPercent,
  getCardDueProximityLabel,
  sortCardTotalsByCurrency,
} from '@/lib/cards-helpers';
import { formatDate, getTodayLimaDateString } from '@/lib/formatters';
import { formatCurrency } from '@/lib/money';
import type { ListCardsResponse } from '@/types/cards';

const MAX_WIDGET_CARDS = 4;

export function CreditCardsWidget(): React.JSX.Element {
  const [data, setData] = React.useState<ListCardsResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const requestIdRef = React.useRef(0);

  const todayLima = getTodayLimaDateString();

  const loadCards = React.useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);

    try {
      const response = await cardsApi.list({ includeArchived: false });
      if (requestId !== requestIdRef.current) {
        return;
      }
      setData(response);
    } catch (err) {
      if (requestId !== requestIdRef.current) {
        return;
      }
      setError(getApiErrorMessage(err, 'No se pudieron cargar las tarjetas de crédito.'));
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  React.useEffect(() => {
    void loadCards();
  }, [loadCards]);

  const sortedTotals = React.useMemo(
    () => (data ? sortCardTotalsByCurrency(data.totalsByCurrency) : []),
    [data],
  );

  const visibleCards = React.useMemo(
    () => (data ? data.cards.slice(0, MAX_WIDGET_CARDS) : []),
    [data],
  );

  return (
    <Card data-testid="credit-cards-widget">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <CreditCard className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Tarjetas de crédito</span>
          </CardTitle>
          <CardDescription>Deuda vigente, utilización y próximo vencimiento</CardDescription>
        </div>

        <Link
          href="/cards"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <span>Ver todas</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </CardHeader>

      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-6 text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            <span>Cargando tarjetas...</span>
          </div>
        ) : error ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="flex items-center justify-between gap-2">
              <span className="text-xs">{error}</span>
              <Button type="button" variant="outline" size="sm" onClick={() => void loadCards()}>
                Reintentar
              </Button>
            </AlertDescription>
          </Alert>
        ) : visibleCards.length === 0 ? (
          <div className="space-y-2 py-4 text-center">
            <p className="text-sm text-muted-foreground">
              No tienes tarjetas de crédito activas registradas.
            </p>
            <Link
              href="/cards"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>Registrar tarjeta</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <>
            {sortedTotals.length > 0 ? (
              <div
                className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-border bg-secondary/40 px-3 py-2 text-xs"
                data-testid="credit-cards-widget-totals"
              >
                {sortedTotals.map((total) => (
                  <span key={total.currency} className="text-muted-foreground">
                    <strong className="text-foreground">{total.currency}:</strong> Deuda{' '}
                    <strong className="text-foreground">
                      {formatCurrency(total.totalCurrentDebt, total.currency)}
                    </strong>{' '}
                    · Disp.{' '}
                    <strong className="text-foreground">
                      {formatCurrency(total.totalAvailableCredit, total.currency)}
                    </strong>
                  </span>
                ))}
              </div>
            ) : null}

            <div className="divide-y divide-border">
              {visibleCards.map((card) => {
                const utilization = calculateCardUtilizationPercent(
                  card.currentDebt,
                  card.creditLimit,
                );
                const cycle = calculateCardBillingCycleLima({
                  billingCloseDay: card.billingCloseDay,
                  paymentDueDay: card.paymentDueDay,
                  referenceDateLima: todayLima,
                });
                const proximityLabel = getCardDueProximityLabel(
                  cycle.nextPaymentDueDate,
                  todayLima,
                );

                return (
                  <div key={card.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/cards/${encodeURIComponent(card.id)}`}
                            className="truncate text-sm font-medium text-foreground hover:text-primary hover:underline"
                          >
                            {card.name}
                          </Link>
                          <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                            {card.currency}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Próx. vencimiento:{' '}
                          <strong className="text-foreground">
                            {formatDate(cycle.nextPaymentDueDate)}
                          </strong>{' '}
                          ({proximityLabel})
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-sm font-semibold tabular-nums text-foreground">
                          {formatCurrency(card.currentDebt, card.currency)}
                        </p>
                        <p className="text-[11px] tabular-nums text-muted-foreground">
                          Disp. {formatCurrency(card.availableCredit, card.currency)}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>Utilización</span>
                        <span className="tabular-nums">{utilization}%</span>
                      </div>
                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full bg-secondary"
                        role="progressbar"
                        aria-valuenow={utilization}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`Utilización de ${card.name}`}
                      >
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${utilization}%` }}
                        />
                      </div>
                    </div>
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
