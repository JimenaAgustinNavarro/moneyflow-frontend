'use client';

import * as React from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Pencil,
  PiggyBank,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { BudgetProgressBar, BudgetStatusBadge } from '@/components/budgets/budget-badges';
import { BudgetFormModal } from '@/components/budgets/budget-form-modal';
import { DeleteBudgetDialog } from '@/components/budgets/delete-budget-dialog';
import { CategoryIconBadge } from '@/components/categories/category-icon';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getApiErrorMessage } from '@/lib/api-error-messages';
import { budgetsApi } from '@/lib/budgets-api';
import { formatCopyBudgetsFeedback, sortBudgetTotalsByCurrency } from '@/lib/budgets-helpers';
import { categoriesApi } from '@/lib/categories-api';
import { formatMonthLabelEs, isValidMonthString } from '@/lib/dashboard-utils';
import { getCurrentLimaMonthString, shiftMonth } from '@/lib/formatters';
import { formatCurrency, isZeroMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { BudgetView, ListBudgetsResponse } from '@/types/budgets';
import type { CategoryView } from '@/types/categories';
import type { FundCurrencyCode } from '@/types/funds';

type CurrencyFilter = 'ALL' | FundCurrencyCode;

const CURRENCY_FILTER_OPTIONS: readonly { value: CurrencyFilter; label: string }[] = [
  { value: 'ALL', label: 'Todas' },
  { value: 'PEN', label: 'PEN' },
  { value: 'USD', label: 'USD' },
];

export default function BudgetsPage(): React.JSX.Element {
  const currentLimaMonth = React.useMemo(() => getCurrentLimaMonthString(), []);

  const [month, setMonth] = React.useState<string>(currentLimaMonth);
  const [currencyFilter, setCurrencyFilter] = React.useState<CurrencyFilter>('ALL');

  const [data, setData] = React.useState<ListBudgetsResponse | null>(null);
  const [expenseCategories, setExpenseCategories] = React.useState<CategoryView[]>([]);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = React.useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = React.useState<number>(0);

  const [isCopying, setIsCopying] = React.useState<boolean>(false);
  const [isFormOpen, setIsFormOpen] = React.useState<boolean>(false);
  const [editingBudget, setEditingBudget] = React.useState<BudgetView | null>(null);
  const [deletingBudget, setDeletingBudget] = React.useState<BudgetView | null>(null);

  const requestIdRef = React.useRef<number>(0);
  const categoriesRequestIdRef = React.useRef<number>(0);

  React.useEffect(() => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setErrorMessage(null);

    const currencyParam = currencyFilter === 'ALL' ? undefined : currencyFilter;

    budgetsApi
      .list({ yearMonth: month, currency: currencyParam })
      .then((response) => {
        if (requestId !== requestIdRef.current) {
          return;
        }
        setData(response);
      })
      .catch((error: unknown) => {
        if (requestId !== requestIdRef.current) {
          return;
        }
        setErrorMessage(
          getApiErrorMessage(error, 'No se pudieron cargar los presupuestos mensuales.', {
            domain: 'budgets',
          }),
        );
      })
      .finally(() => {
        if (requestId === requestIdRef.current) {
          setIsLoading(false);
        }
      });
  }, [month, currencyFilter, reloadNonce]);

  React.useEffect(() => {
    const requestId = ++categoriesRequestIdRef.current;
    categoriesApi
      .list({ kind: 'EXPENSE', includeArchived: false })
      .then((response) => {
        if (requestId !== categoriesRequestIdRef.current) {
          return;
        }
        setExpenseCategories(response.categories);
      })
      .catch(() => {
        if (requestId !== categoriesRequestIdRef.current) {
          return;
        }
        setExpenseCategories([]);
      });
  }, []);

  const sortedTotals = React.useMemo(
    () => (data ? sortBudgetTotalsByCurrency(data.totalsByCurrency) : []),
    [data],
  );

  const budgets = data?.budgets ?? [];
  const monthLabel = formatMonthLabelEs(month);
  const isCurrentMonth = month === currentLimaMonth;

  const handleMonthInputChange = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const nextValue = event.target.value;
    if (isValidMonthString(nextValue)) {
      setMonth(nextValue);
    }
  };

  const handleCopyFromPrevious = async (): Promise<void> => {
    if (isCopying) {
      return;
    }

    setIsCopying(true);
    setErrorMessage(null);
    setFeedbackMessage(null);
    try {
      const result = await budgetsApi.copyFromPrevious({ targetYearMonth: month });
      setFeedbackMessage(formatCopyBudgetsFeedback(result));
      setReloadNonce((prev) => prev + 1);
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'No se pudieron copiar los presupuestos del mes anterior.', {
          domain: 'budgets',
        }),
      );
    } finally {
      setIsCopying(false);
    }
  };

  const handleOpenCreate = (): void => {
    setEditingBudget(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (budget: BudgetView): void => {
    setEditingBudget(budget);
    setIsFormOpen(true);
  };

  const handleFormSuccess = (savedBudget: BudgetView, mode: 'create' | 'edit'): void => {
    setFeedbackMessage(
      mode === 'create'
        ? `Presupuesto creado para ${savedBudget.categoryName} (${savedBudget.currency}).`
        : `Presupuesto actualizado para ${savedBudget.categoryName} (${savedBudget.currency}).`,
    );
    if (savedBudget.yearMonth !== month) {
      setMonth(savedBudget.yearMonth);
    } else {
      setReloadNonce((prev) => prev + 1);
    }
  };

  const handleDeleteSuccess = (): void => {
    setDeletingBudget(null);
    setFeedbackMessage('Presupuesto eliminado correctamente.');
    setReloadNonce((prev) => prev + 1);
  };

  return (
    <section className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground">
            <PiggyBank className="h-6 w-6 text-primary" aria-hidden="true" />
            <span>Presupuestos Mensuales</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Controla tus topes de gasto neto de {monthLabel} (zona horaria America/Lima).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isCopying || isLoading}
            onClick={() => void handleCopyFromPrevious()}
          >
            <Copy className="mr-1.5 h-4 w-4" aria-hidden="true" />
            <span>{isCopying ? 'Copiando...' : 'Copiar del mes anterior'}</span>
          </Button>
          <Button type="button" onClick={handleOpenCreate}>
            <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
            <span>Nuevo presupuesto</span>
          </Button>
        </div>
      </div>

      {/* Controles: selector de mes y filtro de moneda */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label="Mes anterior"
              onClick={() => setMonth((prev) => shiftMonth(prev, -1))}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only sm:ml-1">Mes anterior</span>
            </Button>

            <div className="flex items-center gap-2 rounded-md border border-border bg-secondary/30 px-3 py-1.5 text-sm font-semibold text-foreground">
              <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{monthLabel}</span>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label="Mes siguiente"
              onClick={() => setMonth((prev) => shiftMonth(prev, 1))}
            >
              <span className="sr-only sm:not-sr-only sm:mr-1">Mes siguiente</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>

            <input
              type="month"
              aria-label="Seleccionar mes"
              value={month}
              onChange={handleMonthInputChange}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />

            {!isCurrentMonth ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setMonth(currentLimaMonth)}
              >
                Mes actual
              </Button>
            ) : null}
          </div>

          <div
            role="tablist"
            aria-label="Filtrar por moneda"
            className="inline-flex rounded-lg border border-border bg-secondary/40 p-1"
          >
            {CURRENCY_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="tab"
                aria-selected={currencyFilter === opt.value}
                onClick={() => setCurrencyFilter(opt.value)}
                className={cn(
                  'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                  currencyFilter === opt.value
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {feedbackMessage ? (
        <Alert className="border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <AlertDescription>{feedbackMessage}</AlertDescription>
        </Alert>
      ) : null}

      {errorMessage ? (
        <Alert
          variant="destructive"
          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <AlertDescription>{errorMessage}</AlertDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setReloadNonce((prev) => prev + 1)}
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Reintentar
          </Button>
        </Alert>
      ) : null}

      {isLoading ? (
        <div className="space-y-4" aria-label="Cargando presupuestos">
          <div className="grid gap-4 md:grid-cols-2">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="h-32 animate-pulse rounded-xl border border-border bg-card p-6"
              />
            ))}
          </div>
          <div className="h-48 animate-pulse rounded-xl border border-border bg-card p-6" />
        </div>
      ) : (
        <>
          {/* Tarjetas resumen por moneda (PEN antes que USD) */}
          {sortedTotals.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2" aria-label="Resumen por moneda">
              {sortedTotals.map((total) => {
                const hasExceeded = !isZeroMoney(total.totalExceeded);
                return (
                  <Card key={total.currency} data-testid={`budget-summary-${total.currency}`}>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <div>
                        <CardTitle className="text-base">Resumen {total.currency}</CardTitle>
                        <CardDescription>
                          {total.budgetCount}{' '}
                          {total.budgetCount === 1 ? 'presupuesto' : 'presupuestos'} ·{' '}
                          {total.usagePercent}% consumido
                        </CardDescription>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {total.exceededCount > 0 ? (
                          <Badge variant="destructive">{total.exceededCount} excedido(s)</Badge>
                        ) : null}
                        {total.warningCount > 0 ? (
                          <Badge
                            variant="outline"
                            className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                          >
                            {total.warningCount} en alerta
                          </Badge>
                        ) : null}
                      </div>
                    </CardHeader>
                    <CardContent className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                      <div>
                        <p className="text-xs text-muted-foreground">Presupuestado</p>
                        <p className="font-semibold tabular-nums text-foreground">
                          {formatCurrency(total.totalBudgeted, total.currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Gastado neto</p>
                        <p className="font-semibold tabular-nums text-foreground">
                          {formatCurrency(total.totalSpent, total.currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Disponible</p>
                        <p className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                          {formatCurrency(total.totalRemaining, total.currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Excedido</p>
                        <p
                          className={cn(
                            'font-semibold tabular-nums',
                            hasExceeded ? 'text-destructive' : 'text-muted-foreground',
                          )}
                        >
                          {formatCurrency(total.totalExceeded, total.currency)}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : null}

          {/* Lista de presupuestos */}
          {budgets.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center gap-3 p-8 text-center">
                <PiggyBank className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-base font-semibold text-foreground">
                    No hay presupuestos configurados para {monthLabel}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Crea un presupuesto nuevo o copia los del mes anterior para controlar tus
                    gastos.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isCopying}
                    onClick={() => void handleCopyFromPrevious()}
                  >
                    <Copy className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    <span>Copiar del mes anterior</span>
                  </Button>
                  <Button type="button" onClick={handleOpenCreate}>
                    <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    <span>Crear presupuesto</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {budgets.map((budget) => {
                const isExceeded = budget.alertStatus === 'EXCEEDED';
                return (
                  <Card key={budget.id} data-testid={`budget-card-${budget.id}`}>
                    <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <CategoryIconBadge
                          iconName={budget.categoryIcon}
                          colorHex={budget.categoryColor}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <CardTitle className="truncate text-base">
                              {budget.categoryName}
                            </CardTitle>
                            <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                              {budget.currency}
                            </Badge>
                            {budget.categoryIsArchived ? (
                              <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                                Categoría archivada
                              </Badge>
                            ) : null}
                          </div>
                          <CardDescription>
                            Alerta al {budget.alertThresholdPercent}% del límite
                          </CardDescription>
                        </div>
                      </div>

                      <BudgetStatusBadge status={budget.alertStatus} />
                    </CardHeader>

                    <CardContent className="space-y-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">
                            Gastado:{' '}
                            <strong className="tabular-nums text-foreground">
                              {formatCurrency(budget.spentAmount, budget.currency)}
                            </strong>{' '}
                            de{' '}
                            <strong className="tabular-nums text-foreground">
                              {formatCurrency(budget.amount, budget.currency)}
                            </strong>
                          </span>
                          <span
                            className={cn(
                              'font-semibold tabular-nums',
                              isExceeded ? 'text-destructive' : 'text-foreground',
                            )}
                          >
                            {budget.usagePercent}%
                          </span>
                        </div>

                        <BudgetProgressBar
                          usagePercent={budget.usagePercent}
                          alertStatus={budget.alertStatus}
                          categoryName={budget.categoryName}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                        {isExceeded ? (
                          <span className="font-medium text-destructive">
                            Excedido por {formatCurrency(budget.exceededAmount, budget.currency)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">
                            Disponible:{' '}
                            <strong className="tabular-nums text-foreground">
                              {formatCurrency(budget.remainingAmount, budget.currency)}
                            </strong>
                          </span>
                        )}

                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Editar presupuesto de ${budget.categoryName}`}
                            onClick={() => handleOpenEdit(budget)}
                          >
                            <Pencil className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                            Editar
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Eliminar presupuesto de ${budget.categoryName}`}
                            onClick={() => setDeletingBudget(budget)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                            Eliminar
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      <BudgetFormModal
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        defaultYearMonth={month}
        expenseCategories={expenseCategories}
        budget={editingBudget}
        onSuccess={handleFormSuccess}
      />

      <DeleteBudgetDialog
        open={Boolean(deletingBudget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingBudget(null);
          }
        }}
        budget={deletingBudget}
        onSuccess={handleDeleteSuccess}
      />
    </section>
  );
}
