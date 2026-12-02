'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getApiErrorMessage } from '@/lib/api-error-messages';
import { budgetsApi } from '@/lib/budgets-api';
import {
  BUDGET_CURRENCIES,
  BUDGET_CURRENCY_LABELS,
  BUDGET_DEFAULT_THRESHOLD,
  BUDGET_THRESHOLD_MAX,
  BUDGET_THRESHOLD_MIN,
  buildCreateBudgetPayload,
  buildUpdateBudgetPayload,
  createBudgetSchema,
  createUpdateBudgetSchema,
  type CreateBudgetFormValues,
  type UpdateBudgetFormValues,
} from '@/lib/budgets-schemas';
import { formatMonthLabelEs } from '@/lib/dashboard-utils';
import type { BudgetView } from '@/types/budgets';
import type { CategoryView } from '@/types/categories';

export interface BudgetFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultYearMonth: string;
  expenseCategories: readonly CategoryView[];
  budget?: BudgetView | null;
  onSuccess: (savedBudget: BudgetView, mode: 'create' | 'edit') => void | Promise<void>;
}

const SELECT_CLASS_NAME =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50';

export function BudgetFormModal({
  open,
  onOpenChange,
  defaultYearMonth,
  expenseCategories,
  budget,
  onSuccess,
}: BudgetFormModalProps): React.JSX.Element {
  const isEditing = Boolean(budget);
  const titleId = React.useId();
  const descriptionId = React.useId();

  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const activeExpenseCategories = React.useMemo(
    () => expenseCategories.filter((cat) => cat.kind === 'EXPENSE' && !cat.isArchived),
    [expenseCategories],
  );

  const createForm = useForm<CreateBudgetFormValues>({
    resolver: zodResolver(createBudgetSchema),
    defaultValues: {
      categoryId: activeExpenseCategories[0]?.id ?? '',
      currency: 'PEN',
      yearMonth: defaultYearMonth,
      amount: '',
      alertThresholdPercent: String(BUDGET_DEFAULT_THRESHOLD),
    },
  });

  const editSchema = React.useMemo(
    () => (budget ? createUpdateBudgetSchema(budget) : null),
    [budget],
  );

  const editForm = useForm<UpdateBudgetFormValues>({
    resolver: editSchema ? zodResolver(editSchema) : undefined,
    defaultValues: {
      amount: budget?.amount ?? '',
      alertThresholdPercent: budget
        ? String(budget.alertThresholdPercent)
        : String(BUDGET_DEFAULT_THRESHOLD),
    },
  });

  const prevOpenRef = React.useRef(false);
  const prevBudgetIdRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    const currentBudgetId = budget?.id ?? null;
    const justOpened = open && !prevOpenRef.current;
    const budgetChanged = open && currentBudgetId !== prevBudgetIdRef.current;

    if (justOpened || budgetChanged) {
      setSubmitError(null);
      if (budget) {
        editForm.reset({
          amount: budget.amount,
          alertThresholdPercent: String(budget.alertThresholdPercent),
        });
      } else {
        createForm.reset({
          categoryId: activeExpenseCategories[0]?.id ?? '',
          currency: 'PEN',
          yearMonth: defaultYearMonth,
          amount: '',
          alertThresholdPercent: String(BUDGET_DEFAULT_THRESHOLD),
        });
      }
    }

    prevOpenRef.current = open;
    prevBudgetIdRef.current = currentBudgetId;
  }, [open, budget, defaultYearMonth, activeExpenseCategories, createForm, editForm]);

  const isSubmitting = isEditing
    ? editForm.formState.isSubmitting
    : createForm.formState.isSubmitting;

  const handleCreateSubmit = createForm.handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      const payload = buildCreateBudgetPayload(values);
      const response = await budgetsApi.create(payload);
      onOpenChange(false);
      await onSuccess(response.budget, 'create');
    } catch (error) {
      setSubmitError(
        getApiErrorMessage(error, 'No se pudo crear el presupuesto.', {
          domain: 'budgets',
        }),
      );
    }
  });

  const handleEditSubmit = editForm.handleSubmit(async (values) => {
    if (!budget) {
      return;
    }

    setSubmitError(null);
    const payload = buildUpdateBudgetPayload(values, budget);
    if (Object.keys(payload).length === 0) {
      setSubmitError('Modifica el monto o el umbral de alerta antes de guardar.');
      return;
    }

    try {
      const response = await budgetsApi.update(budget.id, payload);
      onOpenChange(false);
      await onSuccess(response.budget, 'edit');
    } catch (error) {
      setSubmitError(
        getApiErrorMessage(error, 'No se pudo actualizar el presupuesto.', {
          domain: 'budgets',
        }),
      );
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      titleId={titleId}
      descriptionId={descriptionId}
      closeDisabled={isSubmitting}
    >
      <DialogHeader>
        <DialogTitle id={titleId}>
          {isEditing ? 'Editar presupuesto' : 'Nuevo presupuesto mensual'}
        </DialogTitle>
        <DialogDescription id={descriptionId}>
          {isEditing
            ? 'Actualiza el monto límite o el porcentaje de alerta preventiva.'
            : 'Define un tope de gasto mensual para una categoría de egreso activa.'}
        </DialogDescription>
      </DialogHeader>

      {submitError ? (
        <Alert variant="destructive" className="mt-4">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      ) : null}

      {isEditing && budget ? (
        <form onSubmit={handleEditSubmit} className="mt-4 space-y-4" noValidate>
          <div className="rounded-lg border border-border bg-secondary/30 p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-foreground">{budget.categoryName}</span>
              <Badge variant="outline">{budget.currency}</Badge>
              {budget.categoryIsArchived ? (
                <Badge variant="secondary">Categoría archivada</Badge>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Mes: {formatMonthLabelEs(budget.yearMonth)} ({budget.yearMonth})
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-budget-amount">Monto límite ({budget.currency})</Label>
            <Input
              id="edit-budget-amount"
              type="text"
              inputMode="decimal"
              placeholder="500.00"
              disabled={isSubmitting}
              {...editForm.register('amount')}
            />
            {editForm.formState.errors.amount ? (
              <p className="text-xs text-destructive">
                {editForm.formState.errors.amount.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-budget-threshold">
              Umbral de alerta ({BUDGET_THRESHOLD_MIN}–{BUDGET_THRESHOLD_MAX}%)
            </Label>
            <Input
              id="edit-budget-threshold"
              type="number"
              min={BUDGET_THRESHOLD_MIN}
              max={BUDGET_THRESHOLD_MAX}
              step={1}
              disabled={isSubmitting}
              {...editForm.register('alertThresholdPercent')}
            />
            {editForm.formState.errors.alertThresholdPercent ? (
              <p className="text-xs text-destructive">
                {editForm.formState.errors.alertThresholdPercent.message}
              </p>
            ) : null}
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Guardando...' : 'Guardar cambios'}
            </Button>
          </DialogFooter>
        </form>
      ) : (
        <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="create-budget-category">Categoría de gasto</Label>
            <select
              id="create-budget-category"
              className={SELECT_CLASS_NAME}
              disabled={isSubmitting || activeExpenseCategories.length === 0}
              {...createForm.register('categoryId')}
            >
              {activeExpenseCategories.length === 0 ? (
                <option value="">No hay categorías de gasto activas</option>
              ) : (
                activeExpenseCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))
              )}
            </select>
            {createForm.formState.errors.categoryId ? (
              <p className="text-xs text-destructive">
                {createForm.formState.errors.categoryId.message}
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="create-budget-currency">Moneda</Label>
              <select
                id="create-budget-currency"
                className={SELECT_CLASS_NAME}
                disabled={isSubmitting}
                {...createForm.register('currency')}
              >
                {BUDGET_CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {BUDGET_CURRENCY_LABELS[code]}
                  </option>
                ))}
              </select>
              {createForm.formState.errors.currency ? (
                <p className="text-xs text-destructive">
                  {createForm.formState.errors.currency.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="create-budget-month">Mes</Label>
              <Input
                id="create-budget-month"
                type="month"
                disabled={isSubmitting}
                {...createForm.register('yearMonth')}
              />
              {createForm.formState.errors.yearMonth ? (
                <p className="text-xs text-destructive">
                  {createForm.formState.errors.yearMonth.message}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="create-budget-amount">Monto límite</Label>
              <Input
                id="create-budget-amount"
                type="text"
                inputMode="decimal"
                placeholder="500.00"
                disabled={isSubmitting}
                {...createForm.register('amount')}
              />
              {createForm.formState.errors.amount ? (
                <p className="text-xs text-destructive">
                  {createForm.formState.errors.amount.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="create-budget-threshold">
                Umbral de alerta ({BUDGET_THRESHOLD_MIN}–{BUDGET_THRESHOLD_MAX}%)
              </Label>
              <Input
                id="create-budget-threshold"
                type="number"
                min={BUDGET_THRESHOLD_MIN}
                max={BUDGET_THRESHOLD_MAX}
                step={1}
                disabled={isSubmitting}
                {...createForm.register('alertThresholdPercent')}
              />
              {createForm.formState.errors.alertThresholdPercent ? (
                <p className="text-xs text-destructive">
                  {createForm.formState.errors.alertThresholdPercent.message}
                </p>
              ) : null}
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || activeExpenseCategories.length === 0}
            >
              {isSubmitting ? 'Creando...' : 'Crear presupuesto'}
            </Button>
          </DialogFooter>
        </form>
      )}
    </Dialog>
  );
}
