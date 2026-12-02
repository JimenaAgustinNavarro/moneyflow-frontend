'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, X } from 'lucide-react';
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
import { goalsApi } from '@/lib/goals-api';
import {
  GOAL_NAME_MAX_LENGTH,
  GOAL_NOTES_MAX_LENGTH,
  buildCreateGoalPayload,
  buildUpdateGoalPayload,
  createGoalSchema,
  createUpdateGoalSchema,
  type CreateGoalFormValues,
  type UpdateGoalFormValues,
} from '@/lib/goals-schemas';
import { formatCurrency } from '@/lib/money';
import type { FundView } from '@/types/funds';
import type { GoalView } from '@/types/goals';

export interface GoalFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  availableFunds: readonly FundView[];
  goal?: GoalView | null;
  onSuccess: (savedGoal: GoalView, mode: 'create' | 'edit') => void | Promise<void>;
}

const SELECT_CLASS_NAME =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50';

const TEXTAREA_CLASS_NAME =
  'flex min-h-[84px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50';

export function GoalFormModal({
  open,
  onOpenChange,
  availableFunds,
  goal,
  onSuccess,
}: GoalFormModalProps): React.JSX.Element {
  const isEditing = Boolean(goal);
  const titleId = React.useId();
  const descriptionId = React.useId();

  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const createForm = useForm<CreateGoalFormValues>({
    resolver: zodResolver(createGoalSchema),
    defaultValues: {
      fundId: availableFunds[0]?.id ?? '',
      name: '',
      targetAmount: '',
      targetDate: '',
      notes: '',
    },
  });

  const updateSchema = React.useMemo(
    () => (goal ? createUpdateGoalSchema(goal) : null),
    [goal],
  );

  const editForm = useForm<UpdateGoalFormValues>({
    resolver: updateSchema ? zodResolver(updateSchema) : undefined,
    defaultValues: {
      name: goal?.name ?? '',
      targetAmount: goal?.targetAmount ?? '',
      targetDate: goal?.targetDate ?? '',
      notes: goal?.notes ?? '',
    },
  });

  React.useEffect(() => {
    if (!open) {
      return;
    }

    setSubmitError(null);
    if (goal) {
      editForm.reset({
        name: goal.name,
        targetAmount: goal.targetAmount,
        targetDate: goal.targetDate ?? '',
        notes: goal.notes ?? '',
      });
    } else {
      createForm.reset({
        fundId: availableFunds[0]?.id ?? '',
        name: '',
        targetAmount: '',
        targetDate: '',
        notes: '',
      });
    }
  }, [open, goal, availableFunds, createForm, editForm]);

  const isSubmitting = isEditing
    ? editForm.formState.isSubmitting
    : createForm.formState.isSubmitting;

  const selectedCreateFundId = createForm.watch('fundId');
  const selectedCreateFund = React.useMemo(
    () => availableFunds.find((fund) => fund.id === selectedCreateFundId) ?? null,
    [availableFunds, selectedCreateFundId],
  );

  const editTargetDateValue = editForm.watch('targetDate');
  const editNotesValue = editForm.watch('notes');

  const handleCreateSubmit = createForm.handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      const payload = buildCreateGoalPayload(values);
      const response = await goalsApi.create(payload);
      onOpenChange(false);
      await onSuccess(response.goal, 'create');
    } catch (error) {
      setSubmitError(
        getApiErrorMessage(error, 'No se pudo crear la meta de ahorro.', {
          domain: 'goals',
        }),
      );
    }
  });

  const handleEditSubmit = editForm.handleSubmit(async (values) => {
    if (!goal) {
      return;
    }
    setSubmitError(null);
    try {
      const payload = buildUpdateGoalPayload(values, goal);
      const response = await goalsApi.update(goal.id, payload);
      onOpenChange(false);
      await onSuccess(response.goal, 'edit');
    } catch (error) {
      setSubmitError(
        getApiErrorMessage(error, 'No se pudo actualizar la meta de ahorro.', {
          domain: 'goals',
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
          {isEditing ? 'Editar meta de ahorro' : 'Nueva meta de ahorro'}
        </DialogTitle>
        <DialogDescription id={descriptionId}>
          {isEditing
            ? 'Actualiza el nombre, monto objetivo, fecha límite o notas. Puedes limpiar la fecha o las notas si lo deseas.'
            : 'Vincula un fondo activo disponible para hacer seguimiento automático a tu objetivo de ahorro.'}
        </DialogDescription>
      </DialogHeader>

      {isEditing && goal ? (
        <form onSubmit={handleEditSubmit} className="mt-4 space-y-4" noValidate>
          {submitError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="rounded-lg border border-border bg-secondary/40 p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-foreground">{goal.fundName}</span>
              <Badge variant="outline">{goal.currency}</Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Saldo actual del fondo:{' '}
              <span className="font-medium tabular-nums text-foreground">
                {formatCurrency(goal.currentAmount, goal.currency)}
              </span>
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-goal-name">Nombre de la meta</Label>
            <Input
              id="edit-goal-name"
              type="text"
              maxLength={GOAL_NAME_MAX_LENGTH}
              disabled={isSubmitting}
              {...editForm.register('name')}
            />
            {editForm.formState.errors.name ? (
              <p className="text-xs text-destructive" role="alert">
                {editForm.formState.errors.name.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-goal-target-amount">Monto objetivo ({goal.currency})</Label>
            <Input
              id="edit-goal-target-amount"
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              disabled={isSubmitting}
              {...editForm.register('targetAmount')}
            />
            {editForm.formState.errors.targetAmount ? (
              <p className="text-xs text-destructive" role="alert">
                {editForm.formState.errors.targetAmount.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="edit-goal-target-date">Fecha objetivo (opcional)</Label>
              {editTargetDateValue.trim().length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs text-muted-foreground"
                  disabled={isSubmitting}
                  onClick={() => editForm.setValue('targetDate', '', { shouldValidate: true })}
                >
                  <X className="mr-1 h-3 w-3" aria-hidden="true" />
                  Limpiar fecha
                </Button>
              ) : null}
            </div>
            <Input
              id="edit-goal-target-date"
              type="date"
              disabled={isSubmitting}
              {...editForm.register('targetDate')}
            />
            {editForm.formState.errors.targetDate ? (
              <p className="text-xs text-destructive" role="alert">
                {editForm.formState.errors.targetDate.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="edit-goal-notes">Notas (opcional)</Label>
              {editNotesValue.trim().length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs text-muted-foreground"
                  disabled={isSubmitting}
                  onClick={() => editForm.setValue('notes', '', { shouldValidate: true })}
                >
                  <X className="mr-1 h-3 w-3" aria-hidden="true" />
                  Limpiar notas
                </Button>
              ) : null}
            </div>
            <textarea
              id="edit-goal-notes"
              maxLength={GOAL_NOTES_MAX_LENGTH}
              className={TEXTAREA_CLASS_NAME}
              placeholder="Ej. Ahorro mensual para fondo de emergencia"
              disabled={isSubmitting}
              {...editForm.register('notes')}
            />
            {editForm.formState.errors.notes ? (
              <p className="text-xs text-destructive" role="alert">
                {editForm.formState.errors.notes.message}
              </p>
            ) : null}
          </div>

          <DialogFooter>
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
          {submitError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          {availableFunds.length === 0 ? (
            <Alert>
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <AlertDescription>
                No tienes fondos activos disponibles sin una meta activa. Completa o archiva una
                meta existente, o crea un nuevo fondo en la sección Fondos.
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="create-goal-fund">Fondo vinculado</Label>
            <select
              id="create-goal-fund"
              className={SELECT_CLASS_NAME}
              disabled={isSubmitting || availableFunds.length === 0}
              {...createForm.register('fundId')}
            >
              {availableFunds.length === 0 ? (
                <option value="">Sin fondos disponibles</option>
              ) : (
                availableFunds.map((fund) => (
                  <option key={fund.id} value={fund.id}>
                    {fund.name} ({fund.currency}) — Saldo: {formatCurrency(fund.balance, fund.currency)}
                  </option>
                ))
              )}
            </select>
            {createForm.formState.errors.fundId ? (
              <p className="text-xs text-destructive" role="alert">
                {createForm.formState.errors.fundId.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="create-goal-name">Nombre de la meta</Label>
            <Input
              id="create-goal-name"
              type="text"
              maxLength={GOAL_NAME_MAX_LENGTH}
              placeholder="Ej. Fondo de Emergencia"
              disabled={isSubmitting || availableFunds.length === 0}
              {...createForm.register('name')}
            />
            {createForm.formState.errors.name ? (
              <p className="text-xs text-destructive" role="alert">
                {createForm.formState.errors.name.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="create-goal-target-amount">
              Monto objetivo {selectedCreateFund ? `(${selectedCreateFund.currency})` : ''}
            </Label>
            <Input
              id="create-goal-target-amount"
              type="text"
              inputMode="decimal"
              placeholder="5000.00"
              disabled={isSubmitting || availableFunds.length === 0}
              {...createForm.register('targetAmount')}
            />
            {createForm.formState.errors.targetAmount ? (
              <p className="text-xs text-destructive" role="alert">
                {createForm.formState.errors.targetAmount.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="create-goal-target-date">Fecha objetivo (opcional)</Label>
            <Input
              id="create-goal-target-date"
              type="date"
              disabled={isSubmitting || availableFunds.length === 0}
              {...createForm.register('targetDate')}
            />
            {createForm.formState.errors.targetDate ? (
              <p className="text-xs text-destructive" role="alert">
                {createForm.formState.errors.targetDate.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="create-goal-notes">Notas (opcional)</Label>
            <textarea
              id="create-goal-notes"
              maxLength={GOAL_NOTES_MAX_LENGTH}
              className={TEXTAREA_CLASS_NAME}
              placeholder="Ej. Cubrir 6 meses de gastos esenciales"
              disabled={isSubmitting || availableFunds.length === 0}
              {...createForm.register('notes')}
            />
            {createForm.formState.errors.notes ? (
              <p className="text-xs text-destructive" role="alert">
                {createForm.formState.errors.notes.message}
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting || availableFunds.length === 0}>
              {isSubmitting ? 'Creando...' : 'Crear meta'}
            </Button>
          </DialogFooter>
        </form>
      )}
    </Dialog>
  );
}
