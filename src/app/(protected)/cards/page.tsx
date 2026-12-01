'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Archive,
  ArrowRight,
  CreditCard,
  Pencil,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { ArchiveCardDialog } from '@/components/cards/archive-card-dialog';
import { CardStatusBadge } from '@/components/cards/card-badges';
import { CardFormModal } from '@/components/cards/card-form-modal';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { getApiErrorMessage } from '@/lib/api-error-messages';
import { cardsApi } from '@/lib/cards-api';
import {
  calculateCardBillingCycleLima,
  calculateCardUtilizationPercent,
  getCardDueProximityLabel,
  sortCardTotalsByCurrency,
} from '@/lib/cards-helpers';
import { CARD_CURRENCIES, CARD_CURRENCY_LABELS } from '@/lib/cards-schemas';
import { formatDate, getTodayLimaDateString } from '@/lib/formatters';
import { formatCurrency, isZeroMoney } from '@/lib/money';
import type { CardCurrencyTotalsView, CardView } from '@/types/cards';
import type { FundCurrencyCode } from '@/types/funds';

const FILTER_SELECT_CLASS =
  'flex h-9 rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export default function CardsPage(): React.JSX.Element {
  const [currencyFilter, setCurrencyFilter] = React.useState<FundCurrencyCode | 'ALL'>('ALL');
  const [includeArchived, setIncludeArchived] = React.useState(false);

  const [cards, setCards] = React.useState<CardView[]>([]);
  const [totalsByCurrency, setTotalsByCurrency] = React.useState<CardCurrencyTotalsView[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editingCard, setEditingCard] = React.useState<CardView | null>(null);
  const [archivingCard, setArchivingCard] = React.useState<CardView | null>(null);

  const requestCounterRef = React.useRef(0);
  const todayLima = getTodayLimaDateString();

  const loadCards = React.useCallback(async () => {
    const requestId = ++requestCounterRef.current;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await cardsApi.list({
        includeArchived,
        currency: currencyFilter === 'ALL' ? undefined : currencyFilter,
      });

      if (requestId !== requestCounterRef.current) {
        return;
      }

      setCards(response.cards);
      setTotalsByCurrency(sortCardTotalsByCurrency(response.totalsByCurrency));
    } catch (error) {
      if (requestId !== requestCounterRef.current) {
        return;
      }
      setErrorMessage(
        getApiErrorMessage(error, 'No se pudieron cargar las tarjetas de crédito.', {
          domain: 'cards',
        }),
      );
    } finally {
      if (requestId === requestCounterRef.current) {
        setIsLoading(false);
      }
    }
  }, [includeArchived, currencyFilter]);

  React.useEffect(() => {
    void loadCards();
  }, [loadCards]);

  const handleOpenCreate = (): void => {
    setEditingCard(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (card: CardView): void => {
    setEditingCard(card);
    setIsFormOpen(true);
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Tarjetas de crédito
          </h1>
          <p className="text-sm text-muted-foreground">
            Administra tus líneas de crédito, ciclos de facturación, compras en cuotas y pagos.
          </p>
        </div>

        <Button type="button" onClick={handleOpenCreate} className="gap-2">
          <Plus className="h-4 w-4" />
          <span>Nueva tarjeta</span>
        </Button>
      </div>

      {/* KPIs por moneda (solo tarjetas activas, orden PEN -> USD) */}
      {totalsByCurrency.length > 0 && (
        <div
          className="grid gap-4 sm:grid-cols-2"
          data-testid="cards-totals-by-currency"
        >
          {totalsByCurrency.map((totals) => (
            <Card key={totals.currency}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">
                    Totales activos · {CARD_CURRENCY_LABELS[totals.currency]}
                  </CardTitle>
                  <Badge variant="outline">
                    {totals.cardCount} {totals.cardCount === 1 ? 'tarjeta' : 'tarjetas'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="grid grid-cols-3 gap-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Deuda actual</p>
                  <p className="font-semibold tabular-nums text-destructive">
                    {formatCurrency(totals.totalCurrentDebt, totals.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Disponible</p>
                  <p className="font-semibold tabular-nums text-income">
                    {formatCurrency(totals.totalAvailableCredit, totals.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Línea total</p>
                  <p className="font-semibold tabular-nums text-foreground">
                    {formatCurrency(totals.totalCreditLimit, totals.currency)}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Filtros */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <Label htmlFor="cards-filter-currency" className="text-xs text-muted-foreground">
                Moneda
              </Label>
              <select
                id="cards-filter-currency"
                value={currencyFilter}
                onChange={(event) =>
                  setCurrencyFilter(event.target.value as FundCurrencyCode | 'ALL')
                }
                className={FILTER_SELECT_CLASS}
              >
                <option value="ALL">Todas</option>
                {CARD_CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(event) => setIncludeArchived(event.target.checked)}
                className="h-4 w-4 rounded border-input"
              />
              <span>Incluir archivadas</span>
            </label>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadCards()}
            disabled={isLoading}
            className="gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Actualizar</span>
          </Button>
        </CardContent>
      </Card>

      {errorMessage && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between gap-2">
            <span>{errorMessage}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadCards()}>
              Reintentar
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((skeleton) => (
            <Card key={skeleton}>
              <CardContent className="space-y-3 py-6">
                <div className="h-5 w-1/3 animate-pulse rounded bg-secondary" />
                <div className="h-4 w-2/3 animate-pulse rounded bg-secondary" />
                <div className="h-2 w-full animate-pulse rounded bg-secondary" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : cards.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <CreditCard className="h-10 w-10 text-muted-foreground" />
            <div className="space-y-1">
              <p className="text-base font-medium text-foreground">
                No hay tarjetas de crédito registradas
              </p>
              <p className="text-sm text-muted-foreground">
                Crea tu primera tarjeta para controlar tus consumos en cuotas y fechas de pago.
              </p>
            </div>
            <Button type="button" onClick={handleOpenCreate} className="gap-2">
              <Plus className="h-4 w-4" />
              <span>Crear primera tarjeta</span>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {cards.map((card) => {
            const utilization = calculateCardUtilizationPercent(
              card.currentDebt,
              card.creditLimit,
            );
            const cycle = calculateCardBillingCycleLima({
              billingCloseDay: card.billingCloseDay,
              paymentDueDay: card.paymentDueDay,
              referenceDateLima: todayLima,
            });
            const canArchive = !card.isArchived && isZeroMoney(card.currentDebt);

            return (
              <Card key={card.id} data-testid={`card-item-${card.id}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
                        <span className="truncate">{card.name}</span>
                        <Badge variant="outline">{card.currency}</Badge>
                        <CardStatusBadge isArchived={card.isArchived} />
                      </CardTitle>
                      <CardDescription>
                        {[
                          card.issuer ?? null,
                          card.lastFour ? `•••• ${card.lastFour}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Sin entidad o dígitos registrados'}
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="grid grid-cols-3 gap-2 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">Deuda actual</p>
                      <p className="font-semibold tabular-nums text-destructive">
                        {formatCurrency(card.currentDebt, card.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Disponible</p>
                      <p className="font-semibold tabular-nums text-income">
                        {formatCurrency(card.availableCredit, card.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Línea</p>
                      <p className="font-semibold tabular-nums text-foreground">
                        {formatCurrency(card.creditLimit, card.currency)}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Utilización</span>
                      <span className="font-medium tabular-nums text-foreground">
                        {utilization}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full bg-primary transition-all"
                        style={{ width: `${utilization}%` }}
                      />
                    </div>
                  </div>

                  <div className="rounded-md border border-border bg-secondary/30 px-3 py-2 text-xs text-muted-foreground">
                    <p>
                      Cierre día <strong className="text-foreground">{card.billingCloseDay}</strong>{' '}
                      · Pago día <strong className="text-foreground">{card.paymentDueDay}</strong>
                    </p>
                    <p className="mt-0.5">
                      Próximo vencimiento:{' '}
                      <strong className="text-foreground">
                        {formatDate(cycle.nextPaymentDueDate)}
                      </strong>{' '}
                      ({getCardDueProximityLabel(cycle.nextPaymentDueDate, todayLima)})
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <Link
                      href={`/cards/${card.id}`}
                      className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                    >
                      <span>Ver detalle</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>

                    {!card.isArchived && (
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenEdit(card)}
                          className="gap-1.5"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Editar</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!canArchive}
                          title={
                            canArchive
                              ? 'Archivar tarjeta'
                              : 'La deuda debe estar en 0.00 para archivar'
                          }
                          onClick={() => setArchivingCard(card)}
                          className="gap-1.5"
                        >
                          <Archive className="h-3.5 w-3.5" />
                          <span>Archivar</span>
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <CardFormModal
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        card={editingCard}
        onSuccess={loadCards}
      />

      <ArchiveCardDialog
        open={Boolean(archivingCard)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setArchivingCard(null);
          }
        }}
        card={archivingCard}
        onSuccess={loadCards}
      />
    </section>
  );
}
