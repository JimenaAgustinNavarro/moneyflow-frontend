'use client';

import * as React from 'react';
import {
  AlertCircle,
  Archive,
  Calendar,
  CheckCircle2,
  Pencil,
  Plus,
  RotateCcw,
  Target,
} from 'lucide-react';
import { FundIcon } from '@/components/funds/fund-icon';
import {
  GoalOverdueBadge,
  GoalProgressBar,
  GoalStatusBadge,
} from '@/components/goals/goal-badges';
import { GoalFormModal } from '@/components/goals/goal-form-modal';
import {
  GoalStatusDialog,
  type GoalStatusTransitionRequest,
} from '@/components/goals/goal-status-dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getApiErrorMessage } from '@/lib/api-error-messages';
import { formatDate } from '@/lib/formatters';
import { fundsApi } from '@/lib/funds-api';
import { goalsApi } from '@/lib/goals-api';
import { getAvailableFundsForNewGoal, sortGoalTotalsByCurrency } from '@/lib/goals-helpers';
import { formatCurrency, isZeroMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { FundCurrencyCode, FundView } from '@/types/funds';
import type { GoalStatus, GoalView, ListGoalsResponse } from '@/types/goals';

type StatusFilter = 'ALL' | GoalStatus;
type CurrencyFilter = 'ALL' | FundCurrencyCode;

const STATUS_FILTER_OPTIONS: readonly { value: StatusFilter; label: string }[] = [
  { value: 'ACTIVE', label: 'Activas' },
  { value: 'COMPLETED', label: 'Completadas' },
  { value: 'ARCHIVED', label: 'Archivadas' },
  { value: 'ALL', label: 'Todas' },
];

const CURRENCY_FILTER_OPTIONS: readonly { value: CurrencyFilter; label: string }[] = [
  { value: 'ALL', label: 'Todas' },
  { value: 'PEN', label: 'PEN' },
  { value: 'USD', label: 'USD' },
];

export default function GoalsPage(): React.JSX.Element {
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>('ACTIVE');
  const [currencyFilter, setCurrencyFilter] = React.useState<CurrencyFilter>('ALL');

  const [data, setData] = React.useState<ListGoalsResponse | null>(null);
  const [activeFunds, setActiveFunds] = React.useState<FundView[]>([]);
  const [activeGoalFundIds, setActiveGoalFundIds] = React.useState<Set<string>>(() => new Set());

  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = React.useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = React.useState<number>(0);

  const [isFormOpen, setIsFormOpen] = React.useState<boolean>(false);
  const [editingGoal, setEditingGoal] = React.useState<GoalView | null>(null);
  const [statusTransition, setStatusTransition] =
    React.useState<GoalStatusTransitionRequest | null>(null);

  const requestIdRef = React.useRef<number>(0);
  const auxRequestIdRef = React.useRef<number>(0);

  React.useEffect(() => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setErrorMessage(null);

    const statusParam = statusFilter === 'ALL' ? undefined : statusFilter;
    const currencyParam = currencyFilter === 'ALL' ? undefined : currencyFilter;

    goalsApi
      .list({ status: statusParam, currency: currencyParam })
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
          getApiErrorMessage(error, 'No se pudieron cargar las metas de ahorro.', {
            domain: 'goals',
          }),
        );
      })
      .finally(() => {
        if (requestId === requestIdRef.current) {
          setIsLoading(false);
        }
      });
  }, [statusFilter, currencyFilter, reloadNonce]);

  React.useEffect(() => {
    const requestId = ++auxRequestIdRef.current;

    Promise.all([
      fundsApi.list({ includeArchived: false }),
      goalsApi.list({ status: 'ACTIVE' }),
    ])
      .then(([fundsRes, activeGoalsRes]) => {
        if (requestId !== auxRequestIdRef.current) {
          return;
        }
        setActiveFunds(fundsRes.funds);
        setActiveGoalFundIds(new Set(activeGoalsRes.goals.map((goal) => goal.fundId)));
      })
      .catch(() => {
        if (requestId !== auxRequestIdRef.current) {
          return;
        }
      });
  }, [reloadNonce]);

  const sortedTotals = React.useMemo(
    () => (data ? sortGoalTotalsByCurrency(data.totalsByCurrency) : []),
    [data],
  );

  const availableFundsForCreation = React.useMemo(
    () => getAvailableFundsForNewGoal(activeFunds, activeGoalFundIds),
    [activeFunds, activeGoalFundIds],
  );

  const goals = data?.goals ?? [];

  const handleOpenCreateModal = (): void => {
    setEditingGoal(null);
    setIsFormOpen(true);
  };

  const handleOpenEditModal = (goal: GoalView): void => {
    setEditingGoal(goal);
    setIsFormOpen(true);
  };

  const handleFormSuccess = (savedGoal: GoalView, mode: 'create' | 'edit'): void => {
    setFeedbackMessage(
      mode === 'create'
        ? `Meta "${savedGoal.name}" creada correctamente.`
        : `Meta "${savedGoal.name}" actualizada correctamente.`,
    );
    setReloadNonce((prev) => prev + 1);
  };

  const handleStatusSuccess = (updatedGoal: GoalView): void => {
    const labelByStatus: Record<GoalStatus, string> = {
      ACTIVE: 'reactivada',
      COMPLETED: 'marcada como completada',
      ARCHIVED: 'archivada',
    };
    setFeedbackMessage(`Meta "${updatedGoal.name}" ${labelByStatus[updatedGoal.status]}.`);
    setReloadNonce((prev) => prev + 1);
  };

  return (
    <section className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Metas de Ahorro</h1>
          <p className="text-sm text-muted-foreground">
            Vincula fondos activos a objetivos de ahorro y controla su progreso real.
          </p>
        </div>

        <Button type="button" onClick={handleOpenCreateModal} className="gap-1.5">
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Nueva meta</span>
        </Button>
      </div>

      {/* Filtros de estado y moneda */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por estado">
            <span className="text-xs font-medium text-muted-foreground">Estado:</span>
            {STATUS_FILTER_OPTIONS.map((option) => {
              const selected = statusFilter === option.value;
              return (
                <Button
                  key={option.value}
                  type="button"
                  size="sm"
                  variant={selected ? 'default' : 'outline'}
                  aria-pressed={selected}
                  onClick={() => setStatusFilter(option.value)}
                >
                  {option.label}
                </Button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por moneda">
            <span className="text-xs font-medium text-muted-foreground">Moneda:</span>
            {CURRENCY_FILTER_OPTIONS.map((option) => {
              const selected = currencyFilter === option.value;
              return (
                <Button
                  key={option.value}
                  type="button"
                  size="sm"
                  variant={selected ? 'default' : 'outline'}
                  aria-pressed={selected}
                  onClick={() => setCurrencyFilter(option.value)}
                >
                  {option.label}
                </Button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {feedbackMessage ? (
        <Alert className="border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <AlertDescription className="flex items-center justify-between gap-2">
            <span>{feedbackMessage}</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => setFeedbackMessage(null)}
            >
              Ocultar
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {errorMessage ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <AlertDescription className="flex items-center justify-between gap-2">
            <span>{errorMessage}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setReloadNonce((prev) => prev + 1)}
            >
              Reintentar
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Totales por moneda (PEN -> USD) */}
      {!isLoading && sortedTotals.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2" data-testid="goals-currency-totals">
          {sortedTotals.map((total) => (
            <Card key={total.currency}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">Resumen en {total.currency}</CardTitle>
                  <Badge variant="outline">{total.progressPercent}%</Badge>
                </div>
                <CardDescription>
                  {total.activeCount} {total.activeCount === 1 ? 'activa' : 'activas'} ·{' '}
                  {total.completedCount}{' '}
                  {total.completedCount === 1 ? 'completada' : 'completadas'} ·{' '}
                  {total.archivedCount}{' '}
                  {total.archivedCount === 1 ? 'archivada' : 'archivadas'} (total:{' '}
                  {total.goalCount})
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <GoalProgressBar
                  progressPercent={total.progressPercent}
                  status="ACTIVE"
                  goalName={`Total en ${total.currency}`}
                />
                <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                  <div>
                    <p className="text-muted-foreground">Ahorrado (activas)</p>
                    <p className="font-semibold tabular-nums text-foreground">
                      {formatCurrency(total.totalCurrent, total.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Objetivo (activas)</p>
                    <p className="font-semibold tabular-nums text-foreground">
                      {formatCurrency(total.totalTarget, total.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">
                      {!isZeroMoney(total.totalExceeded) ? 'Excedente' : 'Faltante'}
                    </p>
                    <p
                      className={cn(
                        'font-semibold tabular-nums',
                        !isZeroMoney(total.totalExceeded)
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-foreground',
                      )}
                    >
                      {!isZeroMoney(total.totalExceeded)
                        ? formatCurrency(total.totalExceeded, total.currency)
                        : formatCurrency(total.totalRemaining, total.currency)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {/* Listado de metas */}
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2" aria-label="Cargando metas de ahorro">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-56 animate-pulse rounded-xl border border-border bg-card p-6"
            >
              <div className="h-5 w-40 rounded bg-secondary" />
              <div className="mt-4 h-3 w-full rounded bg-secondary" />
              <div className="mt-4 h-4 w-32 rounded bg-secondary" />
            </div>
          ))}
        </div>
      ) : goals.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center space-y-3 py-12 text-center">
            <Target className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-base font-semibold text-foreground">
                No hay metas de ahorro para los filtros seleccionados
              </p>
              <p className="text-sm text-muted-foreground">
                Crea una nueva meta vinculada a uno de tus fondos activos o cambia los filtros.
              </p>
            </div>
            <Button type="button" onClick={handleOpenCreateModal} className="gap-1.5">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Nueva meta</span>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {goals.map((goal) => {
            const hasExceeded = !isZeroMoney(goal.exceededAmount);
            const canReactivate = goal.status !== 'ACTIVE' && !goal.fundIsArchived;

            return (
              <Card key={goal.id} data-testid={`goal-card-${goal.id}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary/50 text-foreground"
                        style={
                          goal.fundColor
                            ? { borderColor: goal.fundColor, color: goal.fundColor }
                            : undefined
                        }
                      >
                        <FundIcon
                          icon={goal.fundIcon}
                          type={goal.fundType}
                          className="h-5 w-5"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <CardTitle className="truncate text-base">{goal.name}</CardTitle>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          <span className="truncate">{goal.fundName}</span>
                          <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                            {goal.currency}
                          </Badge>
                          {goal.fundIsArchived ? (
                            <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                              Fondo archivado
                            </Badge>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <GoalStatusBadge status={goal.status} />
                      {goal.isOverdue ? <GoalOverdueBadge /> : null}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span>
                        <strong className="tabular-nums text-foreground">
                          {formatCurrency(goal.currentAmount, goal.currency)}
                        </strong>{' '}
                        <span className="text-muted-foreground">
                          de{' '}
                          <span className="tabular-nums">
                            {formatCurrency(goal.targetAmount, goal.currency)}
                          </span>
                        </span>
                      </span>
                      <span className="font-semibold tabular-nums text-foreground">
                        {goal.progressPercent}%
                      </span>
                    </div>

                    <GoalProgressBar
                      progressPercent={goal.progressPercent}
                      status={goal.status}
                      isOverdue={goal.isOverdue}
                      goalName={goal.name}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>
                        {hasExceeded ? (
                          <>
                            Excedente:{' '}
                            <strong className="tabular-nums text-emerald-600 dark:text-emerald-400">
                              +{formatCurrency(goal.exceededAmount, goal.currency)}
                            </strong>
                          </>
                        ) : (
                          <>
                            Faltante:{' '}
                            <strong className="tabular-nums text-foreground">
                              {formatCurrency(goal.remainingAmount, goal.currency)}
                            </strong>
                          </>
                        )}
                      </span>

                      {goal.monthlySuggestedAmount !== null ? (
                        <span>
                          Cuota sugerida:{' '}
                          <strong className="tabular-nums text-foreground">
                            {formatCurrency(goal.monthlySuggestedAmount, goal.currency)}/mes
                          </strong>
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {goal.targetDate || goal.notes ? (
                    <div className="space-y-1.5 rounded-lg border border-border bg-secondary/30 p-3 text-xs">
                      {goal.targetDate ? (
                        <p className="flex items-center gap-1.5 text-muted-foreground">
                          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            Fecha objetivo:{' '}
                            <strong className="text-foreground">
                              {formatDate(goal.targetDate)}
                            </strong>
                          </span>
                        </p>
                      ) : null}
                      {goal.notes ? (
                        <p className="text-muted-foreground">{goal.notes}</p>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenEditModal(goal)}
                    >
                      <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                      Editar
                    </Button>

                    {goal.status === 'ACTIVE' ? (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setStatusTransition({ goal, targetStatus: 'COMPLETED' })
                          }
                        >
                          <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                          Completar
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setStatusTransition({ goal, targetStatus: 'ARCHIVED' })
                          }
                        >
                          <Archive className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                          Archivar
                        </Button>
                      </>
                    ) : null}

                    {goal.status === 'COMPLETED' ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setStatusTransition({ goal, targetStatus: 'ARCHIVED' })
                        }
                      >
                        <Archive className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        Archivar
                      </Button>
                    ) : null}

                    {canReactivate ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setStatusTransition({ goal, targetStatus: 'ACTIVE' })
                        }
                      >
                        <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        Reactivar
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <GoalFormModal
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        availableFunds={availableFundsForCreation}
        goal={editingGoal}
        onSuccess={handleFormSuccess}
      />

      <GoalStatusDialog
        open={Boolean(statusTransition)}
        onOpenChange={(open) => {
          if (!open) {
            setStatusTransition(null);
          }
        }}
        request={statusTransition}
        onSuccess={handleStatusSuccess}
      />
    </section>
  );
}
