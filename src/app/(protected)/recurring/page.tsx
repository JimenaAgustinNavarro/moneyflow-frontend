'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Archive,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Loader2,
  PauseCircle,
  Pencil,
  PlayCircle,
  PlusCircle,
  RotateCcw,
  SkipForward,
} from 'lucide-react';
import { ArchiveRuleDialog } from '@/components/recurring/archive-rule-dialog';
import { PayOccurrenceModal } from '@/components/recurring/pay-occurrence-modal';
import {
  OccurrenceStatusBadge,
  PreviouslyVoidedBadge,
  RecurringFrequencyBadge,
  RecurringKindBadge,
  RecurringRuleStateBadge,
} from '@/components/recurring/recurring-badges';
import { RecurringRuleFormModal } from '@/components/recurring/recurring-rule-form-modal';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ApiError } from '@/lib/api-client';
import { getApiErrorMessage } from '@/lib/api-error-messages';
import { categoriesApi } from '@/lib/categories-api';
import { formatDate, getTodayLimaDateString } from '@/lib/formatters';
import { fundsApi } from '@/lib/funds-api';
import { formatCurrency } from '@/lib/money';
import { recurringApi } from '@/lib/recurring-api';
import {
  countOccurrencesByChip,
  filterOccurrencesByChip,
  getOccurrenceVisualStatus,
  getRelativeDueLabel,
  sortCurrencyTotals,
  type OccurrenceChipFilter,
} from '@/lib/recurring-helpers';
import { cn } from '@/lib/utils';
import type { CategoryKind, CategoryView } from '@/types/categories';
import type { FundCurrencyCode, FundView } from '@/types/funds';
import type {
  ListRecurringOccurrencesResponse,
  RecurringOccurrenceView,
  RecurringRuleView,
} from '@/types/recurring';

type ActiveTab = 'occurrences' | 'rules';

const SELECT_CLASS =
  'flex h-9 rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const CHIP_ORDER: readonly { key: OccurrenceChipFilter; label: string }[] = [
  { key: 'ALL', label: 'Todos' },
  { key: 'OVERDUE', label: 'Vencidas' },
  { key: 'PENDING', label: 'Pendientes' },
  { key: 'PAID', label: 'Pagadas' },
  { key: 'SKIPPED', label: 'Omitidas' },
];

export default function RecurringPage(): React.JSX.Element {
  const [activeTab, setActiveTab] = React.useState<ActiveTab>('occurrences');
  const [chipFilter, setChipFilter] = React.useState<OccurrenceChipFilter>('ALL');
  const [currencyFilter, setCurrencyFilter] = React.useState<'' | FundCurrencyCode>('');
  const [kindFilter, setKindFilter] = React.useState<'' | CategoryKind>('');
  const [includeArchivedRules, setIncludeArchivedRules] = React.useState(false);

  const [occurrencesData, setOccurrencesData] =
    React.useState<ListRecurringOccurrencesResponse | null>(null);
  const [rules, setRules] = React.useState<RecurringRuleView[]>([]);
  const [categories, setCategories] = React.useState<CategoryView[]>([]);
  const [funds, setFunds] = React.useState<FundView[]>([]);

  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = React.useState<string | null>(null);

  const [busyOccurrenceId, setBusyOccurrenceId] = React.useState<string | null>(null);
  const [busyRuleId, setBusyRuleId] = React.useState<string | null>(null);

  const [ruleModalOpen, setRuleModalOpen] = React.useState(false);
  const [editingRule, setEditingRule] = React.useState<RecurringRuleView | null>(null);
  const [payingOccurrence, setPayingOccurrence] = React.useState<RecurringOccurrenceView | null>(
    null,
  );
  const [archivingRule, setArchivingRule] = React.useState<RecurringRuleView | null>(null);
  const [isArchiving, setIsArchiving] = React.useState(false);

  const requestIdRef = React.useRef(0);
  const rulesRequestIdRef = React.useRef(0);
  const includeArchivedRef = React.useRef(includeArchivedRules);
  includeArchivedRef.current = includeArchivedRules;
  const prevIncludeArchivedRef = React.useRef(includeArchivedRules);
  const todayLima = getTodayLimaDateString();

  const loadData = React.useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setLoadError(null);

    try {
      const [occRes, rulesRes, catsRes, fundsRes] = await Promise.all([
        recurringApi.listOccurrences({
          currency: currencyFilter || undefined,
          kind: kindFilter || undefined,
        }),
        recurringApi.listRules({
          includeArchived: includeArchivedRef.current,
          currency: currencyFilter || undefined,
          kind: kindFilter || undefined,
        }),
        categoriesApi.list({ includeArchived: true }),
        fundsApi.list({ includeArchived: true }),
      ]);

      if (requestId !== requestIdRef.current) {
        return;
      }

      setOccurrencesData(occRes);
      setRules(rulesRes.rules);
      setCategories(catsRes.categories);
      setFunds(fundsRes.funds);
    } catch (error) {
      if (requestId !== requestIdRef.current) {
        return;
      }
      setLoadError(
        getApiErrorMessage(error, 'No se pudo cargar la información de obligaciones recurrentes.'),
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [currencyFilter, kindFilter]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  React.useEffect(() => {
    if (prevIncludeArchivedRef.current === includeArchivedRules) {
      return;
    }
    prevIncludeArchivedRef.current = includeArchivedRules;

    const rulesRequestId = ++rulesRequestIdRef.current;
    void (async () => {
      try {
        const rulesRes = await recurringApi.listRules({
          includeArchived: includeArchivedRules,
          currency: currencyFilter || undefined,
          kind: kindFilter || undefined,
        });
        if (rulesRequestId === rulesRequestIdRef.current) {
          setRules(rulesRes.rules);
        }
      } catch (error) {
        if (rulesRequestId === rulesRequestIdRef.current) {
          setActionError(
            getApiErrorMessage(error, 'No se pudieron actualizar las reglas recurrentes.'),
          );
        }
      }
    })();
  }, [includeArchivedRules, currencyFilter, kindFilter]);

  const categoriesById = React.useMemo(
    () => new Map(categories.map((cat) => [cat.id, cat])),
    [categories],
  );

  const fundsById = React.useMemo(() => new Map(funds.map((f) => [f.id, f])), [funds]);

  const occurrences = React.useMemo(
    () => occurrencesData?.occurrences ?? [],
    [occurrencesData],
  );

  const chipCounts = React.useMemo(() => countOccurrencesByChip(occurrences), [occurrences]);

  const filteredOccurrences = React.useMemo(
    () => filterOccurrencesByChip(occurrences, chipFilter),
    [occurrences, chipFilter],
  );

  const sortedTotals = React.useMemo(
    () => sortCurrencyTotals(occurrencesData?.totalsByCurrency ?? []),
    [occurrencesData],
  );

  const handleSkipOccurrence = async (occ: RecurringOccurrenceView): Promise<void> => {
    if (busyOccurrenceId) return;
    setBusyOccurrenceId(occ.id);
    setActionError(null);
    setActionSuccess(null);

    try {
      await recurringApi.skipOccurrence(occ.id);
      setActionSuccess(`Se omitió "${occ.ruleName}" (${formatDate(occ.scheduledDate)}).`);
      await loadData();
    } catch (error) {
      setActionError(getApiErrorMessage(error, 'No se pudo omitir la ocurrencia.'));
      if (error instanceof ApiError && error.statusCode === 409) {
        await loadData();
      }
    } finally {
      setBusyOccurrenceId(null);
    }
  };

  const handleUnskipOccurrence = async (occ: RecurringOccurrenceView): Promise<void> => {
    if (busyOccurrenceId) return;
    setBusyOccurrenceId(occ.id);
    setActionError(null);
    setActionSuccess(null);

    try {
      await recurringApi.unskipOccurrence(occ.id);
      setActionSuccess(`Se restauró "${occ.ruleName}" (${formatDate(occ.scheduledDate)}).`);
      await loadData();
    } catch (error) {
      setActionError(getApiErrorMessage(error, 'No se pudo restaurar la ocurrencia.'));
      if (error instanceof ApiError && error.statusCode === 409) {
        await loadData();
      }
    } finally {
      setBusyOccurrenceId(null);
    }
  };

  const handleToggleRuleActive = async (rule: RecurringRuleView): Promise<void> => {
    if (busyRuleId) return;
    setBusyRuleId(rule.id);
    setActionError(null);
    setActionSuccess(null);

    try {
      if (rule.isActive) {
        await recurringApi.pauseRule(rule.id);
        setActionSuccess(`Regla "${rule.name}" pausada.`);
      } else {
        await recurringApi.resumeRule(rule.id);
        setActionSuccess(`Regla "${rule.name}" reanudada.`);
      }
      await loadData();
    } catch (error) {
      setActionError(getApiErrorMessage(error, 'No se pudo actualizar el estado de la regla.'));
      if (error instanceof ApiError && error.statusCode === 409) {
        await loadData();
      }
    } finally {
      setBusyRuleId(null);
    }
  };

  const handleConfirmArchiveRule = async (): Promise<void> => {
    if (!archivingRule || isArchiving) return;
    setIsArchiving(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      const res = await recurringApi.archiveRule(archivingRule.id);
      setActionSuccess(
        `Regla "${res.rule.name}" archivada (${res.deletedPendingCount} ocurrencias pendientes eliminadas).`,
      );
      setArchivingRule(null);
      await loadData();
    } catch (error) {
      setActionError(getApiErrorMessage(error, 'No se pudo archivar la regla.'));
      if (error instanceof ApiError && error.statusCode === 409) {
        await loadData();
      }
    } finally {
      setIsArchiving(false);
    }
  };

  const openCreateModal = (): void => {
    setEditingRule(null);
    setRuleModalOpen(true);
  };

  const openEditModal = (rule: RecurringRuleView): void => {
    setEditingRule(rule);
    setRuleModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground">
            <CalendarClock className="h-6 w-6 text-primary" aria-hidden="true" />
            <span>Obligaciones Recurrentes</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Zona horaria UTC-5 Lima
            {occurrencesData
              ? ` · Horizonte: ${formatDate(occurrencesData.horizonStart)} — ${formatDate(occurrencesData.horizonEnd)}`
              : ''}
          </p>
        </div>

        <Button type="button" onClick={openCreateModal} className="gap-2 self-start sm:self-auto">
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          <span>Nueva regla</span>
        </Button>
      </div>

      {loadError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{loadError}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadData()}>
              Reintentar
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {actionError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      ) : null}

      {actionSuccess ? (
        <Alert className="border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <AlertDescription>{actionSuccess}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pendiente por pagar / cobrar
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {sortedTotals.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin movimientos en el horizonte</p>
            ) : (
              sortedTotals.map((t) => (
                <div key={t.currency} className="flex items-baseline justify-between text-sm">
                  <span className="font-medium text-muted-foreground">{t.currency}</span>
                  <div className="text-right">
                    <span className="font-semibold text-destructive">
                      -{formatCurrency(t.pendingExpense, t.currency)}
                    </span>
                    <span className="mx-1.5 text-muted-foreground">/</span>
                    <span className="font-semibold text-income">
                      +{formatCurrency(t.pendingIncome, t.currency)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Ejecutado en el horizonte
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {sortedTotals.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin pagos ni cobros aún</p>
            ) : (
              sortedTotals.map((t) => (
                <div key={t.currency} className="flex items-baseline justify-between text-sm">
                  <span className="font-medium text-muted-foreground">{t.currency}</span>
                  <div className="text-right">
                    <span className="font-semibold text-foreground">
                      -{formatCurrency(t.paidExpense, t.currency)}
                    </span>
                    <span className="mx-1.5 text-muted-foreground">/</span>
                    <span className="font-semibold text-income">
                      +{formatCurrency(t.paidIncome, t.currency)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Vencidas sin pagar
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {sortedTotals.length === 0 ? (
              <p className="text-sm text-muted-foreground">0 vencidas</p>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                {sortedTotals.map((t) => (
                  <span key={t.currency} className="text-sm">
                    <strong
                      className={
                        t.overdueCount > 0 ? 'text-destructive' : 'text-foreground'
                      }
                    >
                      {t.overdueCount}
                    </strong>{' '}
                    <span className="text-muted-foreground">en {t.currency}</span>
                  </span>
                ))}
              </div>
            )}
            {chipCounts.OVERDUE > 0 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setActiveTab('occurrences');
                  setChipFilter('OVERDUE');
                }}
              >
                Ver vencidas ({chipCounts.OVERDUE})
              </Button>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-3 border-b border-border pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2" role="tablist" aria-label="Vistas de recurrencia">
          <Button
            type="button"
            role="tab"
            aria-selected={activeTab === 'occurrences'}
            variant={activeTab === 'occurrences' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveTab('occurrences')}
          >
            Próximos 60 días ({occurrences.length})
          </Button>
          <Button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rules'}
            variant={activeTab === 'rules' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveTab('rules')}
          >
            Mis reglas recurrentes ({rules.length})
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar por moneda"
            className={SELECT_CLASS}
            value={currencyFilter}
            onChange={(e) => setCurrencyFilter(e.target.value as '' | FundCurrencyCode)}
          >
            <option value="">Todas las monedas</option>
            <option value="PEN">PEN (Soles)</option>
            <option value="USD">USD (Dólares)</option>
          </select>

          <select
            aria-label="Filtrar por tipo"
            className={SELECT_CLASS}
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as '' | CategoryKind)}
          >
            <option value="">Todos los tipos</option>
            <option value="EXPENSE">Gastos</option>
            <option value="INCOME">Ingresos</option>
          </select>

          {activeTab === 'rules' ? (
            <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={includeArchivedRules}
                onChange={(e) => setIncludeArchivedRules(e.target.checked)}
                className="h-4 w-4 rounded border-input"
              />
              <span>Incluir archivadas</span>
            </label>
          ) : null}
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          <span>Cargando obligaciones recurrentes...</span>
        </div>
      ) : activeTab === 'occurrences' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {CHIP_ORDER.map((chip) => (
              <Button
                key={chip.key}
                type="button"
                variant={chipFilter === chip.key ? 'default' : 'outline'}
                size="sm"
                onClick={() => setChipFilter(chip.key)}
              >
                {chip.label} ({chipCounts[chip.key]})
              </Button>
            ))}
          </div>

          {filteredOccurrences.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No hay ocurrencias que coincidan con los filtros seleccionados.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredOccurrences.map((occ) => {
                const visualStatus = getOccurrenceVisualStatus(occ);
                const categoryName = categoriesById.get(occ.categoryId)?.name ?? 'Categoría';
                const defaultFundName = occ.defaultFundId
                  ? fundsById.get(occ.defaultFundId)?.name
                  : null;
                const isRowBusy = busyOccurrenceId === occ.id;

                return (
                  <Card
                    key={occ.id}
                    className={cn(
                      visualStatus === 'OVERDUE' ? 'border-destructive/50' : '',
                    )}
                  >
                    <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-foreground">{occ.ruleName}</span>
                          <OccurrenceStatusBadge occurrence={occ} />
                          <RecurringKindBadge kind={occ.kind} />
                          <RecurringFrequencyBadge frequency={occ.frequency} />
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span>
                            Fecha: <strong className="text-foreground">{formatDate(occ.scheduledDate)}</strong>{' '}
                            ({getRelativeDueLabel(occ.scheduledDate, todayLima)})
                          </span>
                          <span>Categoría: {categoryName}</span>
                          {defaultFundName ? <span>Fondo sugerido: {defaultFundName}</span> : null}
                        </div>

                        {occ.lastVoidedTransactionId ? (
                          <div className="pt-0.5">
                            <PreviouslyVoidedBadge
                              lastVoidedTransactionId={occ.lastVoidedTransactionId}
                              lastVoidedAt={occ.lastVoidedAt}
                            />
                          </div>
                        ) : null}
                      </div>

                      <div className="flex flex-col items-start gap-3 sm:items-end">
                        <div className="text-right">
                          <p
                            className={cn(
                              'text-base font-bold',
                              occ.kind === 'INCOME' ? 'text-income' : 'text-foreground',
                            )}
                          >
                            {occ.kind === 'INCOME' ? '+' : '-'}
                            {formatCurrency(
                              occ.status === 'PAID' && occ.paidAmount
                                ? occ.paidAmount
                                : occ.expectedAmount,
                              occ.currency,
                            )}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {occ.ruleIsArchived ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/60 px-2.5 py-1 text-xs font-medium text-muted-foreground">
                              <Archive className="h-3 w-3" aria-hidden="true" />
                              <span>Regla archivada</span>
                            </span>
                          ) : null}

                          {!occ.ruleIsArchived && occ.status === 'PENDING' ? (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                disabled={isRowBusy}
                                onClick={() => setPayingOccurrence(occ)}
                              >
                                {occ.kind === 'INCOME' ? 'Registrar cobro' : 'Pagar ahora'}
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isRowBusy}
                                onClick={() => void handleSkipOccurrence(occ)}
                                className="gap-1"
                              >
                                <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Omitir</span>
                              </Button>
                            </>
                          ) : null}

                          {!occ.ruleIsArchived && occ.status === 'SKIPPED' ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isRowBusy}
                              onClick={() => void handleUnskipOccurrence(occ)}
                              className="gap-1"
                            >
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Restaurar</span>
                            </Button>
                          ) : null}

                          {occ.status === 'PAID' && occ.paidTransactionId ? (
                            <Link
                              href={`/transactions/${encodeURIComponent(occ.paidTransactionId)}`}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground shadow-sm hover:bg-secondary"
                            >
                              <span>Ver movimiento</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </Link>
                          ) : null}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : rules.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sin reglas recurrentes</CardTitle>
            <CardDescription>
              Crea tu primera regla recurrente para automatizar el seguimiento de tus pagos e
              ingresos periódicos.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" onClick={openCreateModal} className="gap-2">
              <PlusCircle className="h-4 w-4" />
              <span>Nueva regla</span>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {rules.map((rule) => {
            const categoryName = categoriesById.get(rule.categoryId)?.name ?? 'Categoría';
            const isRowBusy = busyRuleId === rule.id;

            return (
              <Card key={rule.id} className={rule.isArchived ? 'opacity-75' : ''}>
                <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">{rule.name}</span>
                      <RecurringRuleStateBadge
                        isActive={rule.isActive}
                        isArchived={rule.isArchived}
                      />
                      <RecurringKindBadge kind={rule.kind} />
                      <RecurringFrequencyBadge frequency={rule.frequency} />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>Categoría: {categoryName}</span>
                      <span>Inicio: {formatDate(rule.startDate)}</span>
                      {rule.endDate ? <span>Fin: {formatDate(rule.endDate)}</span> : null}
                      <span>Día ancla: {rule.anchorDay}</span>
                    </div>

                    {rule.notes ? (
                      <p className="text-xs text-muted-foreground">{rule.notes}</p>
                    ) : null}
                  </div>

                  <div className="flex flex-col items-start gap-3 sm:items-end">
                    <p
                      className={cn(
                        'text-base font-bold',
                        rule.kind === 'INCOME' ? 'text-income' : 'text-foreground',
                      )}
                    >
                      {rule.kind === 'INCOME' ? '+' : '-'}
                      {formatCurrency(rule.amount, rule.currency)}
                    </p>

                    {!rule.isArchived ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isRowBusy}
                          onClick={() => openEditModal(rule)}
                          className="gap-1"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Editar</span>
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isRowBusy}
                          onClick={() => void handleToggleRuleActive(rule)}
                          className="gap-1"
                        >
                          {rule.isActive ? (
                            <>
                              <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Pausar</span>
                            </>
                          ) : (
                            <>
                              <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Reanudar</span>
                            </>
                          )}
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isRowBusy}
                          onClick={() => setArchivingRule(rule)}
                          className="gap-1 text-destructive hover:text-destructive"
                        >
                          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Archivar</span>
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <RecurringRuleFormModal
        open={ruleModalOpen}
        onOpenChange={setRuleModalOpen}
        rule={editingRule}
        categories={categories}
        funds={funds}
        onSuccess={async (savedRule, mode, materializedCount) => {
          setActionSuccess(
            mode === 'create'
              ? `Regla "${savedRule.name}" creada (${materializedCount ?? 0} ocurrencias generadas).`
              : `Regla "${savedRule.name}" actualizada.`,
          );
          await loadData();
        }}
      />

      <PayOccurrenceModal
        open={Boolean(payingOccurrence)}
        onOpenChange={(open) => {
          if (!open) setPayingOccurrence(null);
        }}
        occurrence={payingOccurrence}
        funds={funds}
        onSuccess={async () => {
          await loadData();
        }}
      />

      <ArchiveRuleDialog
        open={Boolean(archivingRule)}
        onOpenChange={(open) => {
          if (!open) setArchivingRule(null);
        }}
        rule={archivingRule}
        isSubmitting={isArchiving}
        onConfirm={handleConfirmArchiveRule}
      />
    </div>
  );
}
