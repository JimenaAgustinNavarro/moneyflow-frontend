'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Pencil,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react';
import { ArchiveCardDialog } from '@/components/cards/archive-card-dialog';
import {
  CardInstallmentStatusBadge,
  CardOperationKindBadge,
  CardOperationStatusBadge,
  CardStatusBadge,
} from '@/components/cards/card-badges';
import { CardFormModal } from '@/components/cards/card-form-modal';
import { CardPaymentModal } from '@/components/cards/card-payment-modal';
import { CardPurchaseModal } from '@/components/cards/card-purchase-modal';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getApiErrorMessage } from '@/lib/api-error-messages';
import { cardsApi } from '@/lib/cards-api';
import {
  calculateCardBillingCycleLima,
  calculateCardUtilizationPercent,
  getCardDueProximityLabel,
} from '@/lib/cards-helpers';
import {
  CARD_INSTALLMENT_STATUS_LABELS,
  CARD_INSTALLMENT_STATUSES,
  CARD_OPERATION_KIND_LABELS,
  CARD_OPERATION_KINDS,
  CARD_OPERATION_STATUS_LABELS,
  CARD_OPERATION_STATUSES,
  DEFAULT_CARD_LIMIT,
  DEFAULT_CARD_PAGE,
  validateCardDateRange,
} from '@/lib/cards-schemas';
import { categoriesApi } from '@/lib/categories-api';
import { formatDate, getTodayLimaDateString } from '@/lib/formatters';
import { fundsApi } from '@/lib/funds-api';
import { isValidUuid } from '@/lib/funds-schemas';
import { formatCurrency, compareMoney, isZeroMoney } from '@/lib/money';
import type {
  CardInstallmentStatusValue,
  CardInstallmentView,
  CardOperationKindValue,
  CardOperationStatusValue,
  CardOperationView,
  CardView,
} from '@/types/cards';
import type { CategoryView } from '@/types/categories';
import type { FundView } from '@/types/funds';

type DetailTab = 'operations' | 'installments';

const FILTER_SELECT_CLASS =
  'flex h-9 rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export default function CardDetailPage(): React.JSX.Element {
  const params = useParams();
  const rawId = params?.id;
  const cardId = typeof rawId === 'string' ? rawId : Array.isArray(rawId) ? rawId[0] ?? '' : '';
  const isUuidValid = isValidUuid(cardId);

  const [card, setCard] = React.useState<CardView | null>(null);
  const [categories, setCategories] = React.useState<CategoryView[]>([]);
  const [funds, setFunds] = React.useState<FundView[]>([]);
  const [isLoadingCard, setIsLoadingCard] = React.useState(true);
  const [cardError, setCardError] = React.useState<string | null>(null);

  const [activeTab, setActiveTab] = React.useState<DetailTab>('operations');

  // Filtros y paginación de Operaciones
  const [opKind, setOpKind] = React.useState<CardOperationKindValue | ''>('');
  const [opStatus, setOpStatus] = React.useState<CardOperationStatusValue | ''>('');
  const [opFromDate, setOpFromDate] = React.useState('');
  const [opToDate, setOpToDate] = React.useState('');
  const [opPage, setOpPage] = React.useState(DEFAULT_CARD_PAGE);
  const [operations, setOperations] = React.useState<CardOperationView[]>([]);
  const [opTotal, setOpTotal] = React.useState(0);
  const [opTotalPages, setOpTotalPages] = React.useState(0);
  const [isLoadingOps, setIsLoadingOps] = React.useState(false);
  const [opsError, setOpsError] = React.useState<string | null>(null);

  // Filtros y paginación de Cuotas
  const [instStatus, setInstStatus] = React.useState<CardInstallmentStatusValue | ''>('');
  const [instFromDueDate, setInstFromDueDate] = React.useState('');
  const [instToDueDate, setInstToDueDate] = React.useState('');
  const [instPage, setInstPage] = React.useState(DEFAULT_CARD_PAGE);
  const [installments, setInstallments] = React.useState<CardInstallmentView[]>([]);
  const [instTotal, setInstTotal] = React.useState(0);
  const [instTotalPages, setInstTotalPages] = React.useState(0);
  const [isLoadingInst, setIsLoadingInst] = React.useState(false);
  const [instError, setInstError] = React.useState<string | null>(null);

  const [isEditOpen, setIsEditOpen] = React.useState(false);
  const [isArchiveOpen, setIsArchiveOpen] = React.useState(false);
  const [isPurchaseOpen, setIsPurchaseOpen] = React.useState(false);
  const [isPaymentOpen, setIsPaymentOpen] = React.useState(false);

  const cardReqRef = React.useRef(0);
  const opsReqRef = React.useRef(0);
  const instReqRef = React.useRef(0);
  const todayLima = getTodayLimaDateString();

  const loadCardAndCatalogs = React.useCallback(async () => {
    if (!isUuidValid) {
      setIsLoadingCard(false);
      setCard(null);
      setCardError('El identificador de la tarjeta no es válido.');
      return;
    }

    const requestId = ++cardReqRef.current;
    setIsLoadingCard(true);
    setCardError(null);

    try {
      const [cardRes, categoriesRes, fundsRes] = await Promise.all([
        cardsApi.getById(cardId),
        categoriesApi.list({ includeArchived: true }),
        fundsApi.list({ includeArchived: true }),
      ]);

      if (requestId !== cardReqRef.current) {
        return;
      }

      setCard(cardRes.card);
      setCategories(categoriesRes.categories);
      setFunds(fundsRes.funds);
    } catch (error) {
      if (requestId !== cardReqRef.current) {
        return;
      }
      setCard(null);
      setCardError(
        getApiErrorMessage(error, 'No se pudo cargar el detalle de la tarjeta.', {
          domain: 'cards',
        }),
      );
    } finally {
      if (requestId === cardReqRef.current) {
        setIsLoadingCard(false);
      }
    }
  }, [cardId, isUuidValid]);

  const loadOperations = React.useCallback(async () => {
    if (!isUuidValid) {
      return;
    }

    const rangeError = validateCardDateRange(opFromDate, opToDate);
    if (rangeError) {
      setOpsError(rangeError);
      return;
    }

    const requestId = ++opsReqRef.current;
    setIsLoadingOps(true);
    setOpsError(null);

    try {
      const res = await cardsApi.listOperations(cardId, {
        kind: opKind || undefined,
        status: opStatus || undefined,
        fromDate: opFromDate.trim() || undefined,
        toDate: opToDate.trim() || undefined,
        page: opPage,
        limit: DEFAULT_CARD_LIMIT,
      });

      if (requestId !== opsReqRef.current) {
        return;
      }

      setOperations(res.items);
      setOpTotal(res.total);
      setOpTotalPages(res.totalPages);
    } catch (error) {
      if (requestId !== opsReqRef.current) {
        return;
      }
      setOpsError(
        getApiErrorMessage(error, 'No se pudieron cargar las operaciones.', {
          domain: 'cards',
        }),
      );
    } finally {
      if (requestId === opsReqRef.current) {
        setIsLoadingOps(false);
      }
    }
  }, [cardId, isUuidValid, opKind, opStatus, opFromDate, opToDate, opPage]);

  const loadInstallments = React.useCallback(async () => {
    if (!isUuidValid) {
      return;
    }

    const rangeError = validateCardDateRange(instFromDueDate, instToDueDate);
    if (rangeError) {
      setInstError(rangeError);
      return;
    }

    const requestId = ++instReqRef.current;
    setIsLoadingInst(true);
    setInstError(null);

    try {
      const res = await cardsApi.listInstallments(cardId, {
        status: instStatus || undefined,
        fromDueDate: instFromDueDate.trim() || undefined,
        toDueDate: instToDueDate.trim() || undefined,
        page: instPage,
        limit: DEFAULT_CARD_LIMIT,
      });

      if (requestId !== instReqRef.current) {
        return;
      }

      setInstallments(res.items);
      setInstTotal(res.total);
      setInstTotalPages(res.totalPages);
    } catch (error) {
      if (requestId !== instReqRef.current) {
        return;
      }
      setInstError(
        getApiErrorMessage(error, 'No se pudieron cargar las cuotas.', {
          domain: 'cards',
        }),
      );
    } finally {
      if (requestId === instReqRef.current) {
        setIsLoadingInst(false);
      }
    }
  }, [cardId, isUuidValid, instStatus, instFromDueDate, instToDueDate, instPage]);

  React.useEffect(() => {
    void loadCardAndCatalogs();
  }, [loadCardAndCatalogs]);

  React.useEffect(() => {
    if (card) {
      void loadOperations();
    }
  }, [card, loadOperations]);

  React.useEffect(() => {
    if (card) {
      void loadInstallments();
    }
  }, [card, loadInstallments]);

  const categoriesById = React.useMemo(() => {
    const map = new Map<string, CategoryView>();
    for (const category of categories) {
      map.set(category.id.toLowerCase(), category);
    }
    return map;
  }, [categories]);

  const fundsById = React.useMemo(() => {
    const map = new Map<string, FundView>();
    for (const fund of funds) {
      map.set(fund.id.toLowerCase(), fund);
    }
    return map;
  }, [funds]);

  const resolveCategoryLabel = (categoryId: string | null): string | null => {
    if (!categoryId) {
      return null;
    }
    const found = categoriesById.get(categoryId.toLowerCase());
    if (!found) {
      return 'Categoría histórica';
    }
    return found.isArchived ? `${found.name} (Archivada)` : found.name;
  };

  const resolveFundLabel = (fundId: string | null): string | null => {
    if (!fundId) {
      return null;
    }
    const found = fundsById.get(fundId.toLowerCase());
    if (!found) {
      return 'Fondo histórico';
    }
    return found.isArchived ? `${found.name} (Archivado)` : found.name;
  };

  if (isLoadingCard) {
    return (
      <section className="space-y-4">
        <div className="h-6 w-40 animate-pulse rounded bg-secondary" />
        <Card>
          <CardContent className="space-y-3 py-8">
            <div className="h-6 w-1/3 animate-pulse rounded bg-secondary" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-secondary" />
          </CardContent>
        </Card>
      </section>
    );
  }

  if (cardError || !card) {
    return (
      <section className="space-y-4">
        <Link
          href="/cards"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Volver a tarjetas</span>
        </Link>

        <Alert variant="destructive" data-testid="card-detail-error">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Tarjeta no disponible</AlertTitle>
          <AlertDescription className="space-y-2">
            <p>{cardError ?? 'La tarjeta solicitada no fue encontrada.'}</p>
            <Link
              href="/cards"
              className="inline-flex items-center gap-1.5 text-sm font-medium underline underline-offset-4"
            >
              <span>Ir al catálogo de tarjetas</span>
            </Link>
          </AlertDescription>
        </Alert>
      </section>
    );
  }

  const utilization = calculateCardUtilizationPercent(card.currentDebt, card.creditLimit);
  const cycle = calculateCardBillingCycleLima({
    billingCloseDay: card.billingCloseDay,
    paymentDueDay: card.paymentDueDay,
    referenceDateLima: todayLima,
  });
  const canArchive = !card.isArchived && isZeroMoney(card.currentDebt);
  const hasAvailableCredit = compareMoney(card.availableCredit, '0.00') !== 0;
  const hasDebt = compareMoney(card.currentDebt, '0.00') !== 0;

  const handleOperationSuccess = async (): Promise<void> => {
    await Promise.all([loadCardAndCatalogs(), loadOperations(), loadInstallments()]);
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Link
            href="/cards"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Volver a tarjetas</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{card.name}</h1>
            <Badge variant="outline">{card.currency}</Badge>
            <CardStatusBadge isArchived={card.isArchived} />
          </div>

          <p className="text-sm text-muted-foreground">
            {[card.issuer ?? null, card.lastFour ? `•••• ${card.lastFour}` : null]
              .filter(Boolean)
              .join(' · ') || 'Sin entidad o dígitos registrados'}
          </p>
        </div>

        {!card.isArchived && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              onClick={() => setIsPurchaseOpen(true)}
              disabled={!hasAvailableCredit}
              title={
                hasAvailableCredit
                  ? 'Registrar compra con tarjeta'
                  : 'No hay crédito disponible para nuevas compras'
              }
              className="gap-1.5"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Registrar compra</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsPaymentOpen(true)}
              disabled={!hasDebt}
              title={hasDebt ? 'Registrar pago de tarjeta' : 'La tarjeta no tiene deuda pendiente'}
              className="gap-1.5"
            >
              <CreditCard className="h-4 w-4" />
              <span>Registrar pago</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEditOpen(true)}
              className="gap-1.5"
            >
              <Pencil className="h-4 w-4" />
              <span>Editar</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!canArchive}
              title={
                canArchive
                  ? 'Archivar tarjeta'
                  : 'La deuda debe estar en 0.00 para archivar'
              }
              onClick={() => setIsArchiveOpen(true)}
              className="gap-1.5"
            >
              <Archive className="h-4 w-4" />
              <span>Archivar</span>
            </Button>
          </div>
        )}
      </div>

      {/* Resumen financiero y ciclo */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Estado de línea</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Deuda actual</p>
                <p className="text-base font-bold tabular-nums text-destructive">
                  {formatCurrency(card.currentDebt, card.currency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Disponible</p>
                <p className="text-base font-bold tabular-nums text-income">
                  {formatCurrency(card.availableCredit, card.currency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Línea total</p>
                <p className="text-base font-bold tabular-nums text-foreground">
                  {formatCurrency(card.creditLimit, card.currency)}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Utilización de crédito</span>
                <span className="font-medium tabular-nums text-foreground">{utilization}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${utilization}%` }}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-4 w-4 text-primary" />
              <span>Ciclo de facturación (America/Lima)</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Ciclo actual</span>
              <span className="font-medium text-foreground">
                {formatDate(cycle.currentCycle.billingStart)} –{' '}
                {formatDate(cycle.currentCycle.billingEnd)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Próximo vencimiento</span>
              <span className="font-semibold text-foreground">
                {formatDate(cycle.nextPaymentDueDate)} ·{' '}
                {getCardDueProximityLabel(cycle.nextPaymentDueDate, todayLima)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Cierre día {card.billingCloseDay}</span>
              <span>Pago día {card.paymentDueDay}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pestañas Operaciones / Cuotas */}
      <div className="flex items-center gap-2 border-b border-border pb-2" role="tablist">
        <Button
          type="button"
          role="tab"
          aria-selected={activeTab === 'operations'}
          variant={activeTab === 'operations' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('operations')}
        >
          Operaciones ({opTotal})
        </Button>
        <Button
          type="button"
          role="tab"
          aria-selected={activeTab === 'installments'}
          variant={activeTab === 'installments' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('installments')}
        >
          Cuotas ({instTotal})
        </Button>
      </div>

      {activeTab === 'operations' ? (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Historial de operaciones</CardTitle>
                <CardDescription>Compras y pagos registrados en esta tarjeta.</CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadOperations()}
                disabled={isLoadingOps}
                className="gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Actualizar</span>
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <Label htmlFor="op-filter-kind" className="text-xs">
                  Tipo
                </Label>
                <select
                  id="op-filter-kind"
                  value={opKind}
                  onChange={(event) => {
                    setOpKind(event.target.value as CardOperationKindValue | '');
                    setOpPage(1);
                  }}
                  className={FILTER_SELECT_CLASS}
                >
                  <option value="">Todos</option>
                  {CARD_OPERATION_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {CARD_OPERATION_KIND_LABELS[kind]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="op-filter-status" className="text-xs">
                  Estado
                </Label>
                <select
                  id="op-filter-status"
                  value={opStatus}
                  onChange={(event) => {
                    setOpStatus(event.target.value as CardOperationStatusValue | '');
                    setOpPage(1);
                  }}
                  className={FILTER_SELECT_CLASS}
                >
                  <option value="">Todos</option>
                  {CARD_OPERATION_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {CARD_OPERATION_STATUS_LABELS[status]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="op-filter-from" className="text-xs">
                  Desde
                </Label>
                <Input
                  id="op-filter-from"
                  type="date"
                  value={opFromDate}
                  onChange={(event) => {
                    setOpFromDate(event.target.value);
                    setOpPage(1);
                  }}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="op-filter-to" className="text-xs">
                  Hasta
                </Label>
                <Input
                  id="op-filter-to"
                  type="date"
                  value={opToDate}
                  onChange={(event) => {
                    setOpToDate(event.target.value);
                    setOpPage(1);
                  }}
                />
              </div>
            </div>

            {opsError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{opsError}</AlertDescription>
              </Alert>
            )}

            {isLoadingOps ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Cargando operaciones...
              </p>
            ) : operations.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No hay operaciones que coincidan con los filtros seleccionados.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {operations.map((op) => {
                  const categoryLabel = resolveCategoryLabel(op.categoryId);
                  const fundLabel = resolveFundLabel(op.fundId);
                  return (
                    <li
                      key={op.id}
                      className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/transactions/${op.transactionId}`}
                            className="truncate text-sm font-medium text-foreground hover:text-primary hover:underline"
                          >
                            {op.description}
                          </Link>
                          <CardOperationKindBadge kind={op.kind} />
                          <CardOperationStatusBadge status={op.status} />
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(op.occurredOn)}
                          {categoryLabel ? ` · ${categoryLabel}` : ''}
                          {fundLabel ? ` · Fondo: ${fundLabel}` : ''}
                          {op.installmentsCount && op.installmentsCount > 1
                            ? ` · ${op.installmentsCount} cuotas`
                            : ''}
                        </p>
                      </div>

                      <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                        {formatCurrency(op.amount, op.currency)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}

            {opTotalPages > 1 && (
              <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                <span>
                  Página {opPage} de {opTotalPages} ({opTotal} registros)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={opPage <= 1 || isLoadingOps}
                    onClick={() => setOpPage((prev) => Math.max(1, prev - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Anterior</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={opPage >= opTotalPages || isLoadingOps}
                    onClick={() => setOpPage((prev) => prev + 1)}
                  >
                    <span>Siguiente</span>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Calendario de cuotas</CardTitle>
                <CardDescription>
                  Cuotas programadas y anuladas asociadas a tus compras con tarjeta.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadInstallments()}
                disabled={isLoadingInst}
                className="gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Actualizar</span>
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="inst-filter-status" className="text-xs">
                  Estado
                </Label>
                <select
                  id="inst-filter-status"
                  value={instStatus}
                  onChange={(event) => {
                    setInstStatus(event.target.value as CardInstallmentStatusValue | '');
                    setInstPage(1);
                  }}
                  className={FILTER_SELECT_CLASS}
                >
                  <option value="">Todos</option>
                  {CARD_INSTALLMENT_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {CARD_INSTALLMENT_STATUS_LABELS[status]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="inst-filter-from" className="text-xs">
                  Vencimiento desde
                </Label>
                <Input
                  id="inst-filter-from"
                  type="date"
                  value={instFromDueDate}
                  onChange={(event) => {
                    setInstFromDueDate(event.target.value);
                    setInstPage(1);
                  }}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="inst-filter-to" className="text-xs">
                  Vencimiento hasta
                </Label>
                <Input
                  id="inst-filter-to"
                  type="date"
                  value={instToDueDate}
                  onChange={(event) => {
                    setInstToDueDate(event.target.value);
                    setInstPage(1);
                  }}
                />
              </div>
            </div>

            {instError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{instError}</AlertDescription>
              </Alert>
            )}

            {isLoadingInst ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Cargando cuotas...
              </p>
            ) : installments.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No hay cuotas que coincidan con los filtros seleccionados.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {installments.map((inst) => (
                  <li
                    key={inst.id}
                    className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-foreground">
                          Cuota {inst.installmentNumber} / {inst.totalInstallments}
                        </span>
                        <CardInstallmentStatusBadge status={inst.status} />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Vence el <strong className="text-foreground">{formatDate(inst.paymentDueDate)}</strong> ·
                        Ciclo {formatDate(inst.billingStart)} – {formatDate(inst.billingEnd)}
                      </p>
                    </div>

                    <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                      {formatCurrency(inst.amount, inst.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {instTotalPages > 1 && (
              <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                <span>
                  Página {instPage} de {instTotalPages} ({instTotal} cuotas)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={instPage <= 1 || isLoadingInst}
                    onClick={() => setInstPage((prev) => Math.max(1, prev - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Anterior</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={instPage >= instTotalPages || isLoadingInst}
                    onClick={() => setInstPage((prev) => prev + 1)}
                  >
                    <span>Siguiente</span>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <CardFormModal
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        card={card}
        onSuccess={loadCardAndCatalogs}
      />

      <ArchiveCardDialog
        open={isArchiveOpen}
        onOpenChange={setIsArchiveOpen}
        card={card}
        onSuccess={loadCardAndCatalogs}
      />

      <CardPurchaseModal
        open={isPurchaseOpen}
        onOpenChange={setIsPurchaseOpen}
        card={card}
        categories={categories}
        onSuccess={handleOperationSuccess}
      />

      <CardPaymentModal
        open={isPaymentOpen}
        onOpenChange={setIsPaymentOpen}
        card={card}
        funds={funds}
        onSuccess={handleOperationSuccess}
      />
    </section>
  );
}
