'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Calendar } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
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
import { getTodayLimaDateString } from '@/lib/formatters';
import { recurringApi } from '@/lib/recurring-api';
import {
  extractAnchorDayFromDate,
  filterCompatibleCategories,
  filterCompatibleFunds,
  RECURRING_CURRENCY_LABELS,
  RECURRING_KIND_LABELS,
} from '@/lib/recurring-helpers';
import {
  buildCreateRecurringRulePayload,
  buildUpdateRecurringRulePayload,
  createRecurringRuleSchema,
  RECURRING_FREQUENCIES,
  RECURRING_FREQUENCY_LABELS,
  RECURRING_NOTES_MAX_LENGTH,
  RECURRING_RULE_NAME_MAX_LENGTH,
  updateRecurringRuleSchema,
  type CreateRecurringRuleFormValues,
  type UpdateRecurringRuleFormValues,
} from '@/lib/recurring-schemas';
import type { CategoryKind, CategoryView } from '@/types/categories';
import type { FundCurrencyCode, FundView } from '@/types/funds';
import type { RecurringRuleView } from '@/types/recurring';

export interface RecurringRuleFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rule?: RecurringRuleView | null;
  categories: readonly CategoryView[];
  funds: readonly FundView[];
  onSuccess: (savedRule: RecurringRuleView, mode: 'create' | 'edit', materializedCount?: number) => void | Promise<void>;
}

const SELECT_CLASS_NAME =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50';

const TEXTAREA_CLASS_NAME =
  'flex min-h-[76px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50';

const KIND_OPTIONS: readonly CategoryKind[] = ['EXPENSE', 'INCOME'];
const CURRENCY_OPTIONS: readonly FundCurrencyCode[] = ['PEN', 'USD'];

export function RecurringRuleFormModal({
  open,
  onOpenChange,
  rule,
  categories,
  funds,
  onSuccess,
}: RecurringRuleFormModalProps): React.JSX.Element {
  const isEditing = Boolean(rule);
  const titleId = React.useId();
  const descriptionId = React.useId();
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const todayLima = getTodayLimaDateString();

  const createForm = useForm<CreateRecurringRuleFormValues>({
    resolver: zodResolver(createRecurringRuleSchema),
    defaultValues: {
      name: '',
      kind: 'EXPENSE',
      amount: '',
      currency: 'PEN',
      frequency: 'MONTHLY',
      startDate: todayLima,
      endDate: '',
      categoryId: '',
      defaultFundId: '',
      notes: '',
    },
  });

  const editForm = useForm<UpdateRecurringRuleFormValues>({
    resolver: zodResolver(updateRecurringRuleSchema),
    defaultValues: {
      name: rule?.name ?? '',
      amount: rule?.amount ?? '',
      frequency: rule?.frequency ?? 'MONTHLY',
      startDate: rule?.startDate ?? todayLima,
      endDate: rule?.endDate ?? '',
      categoryId: rule?.categoryId ?? '',
      defaultFundId: rule?.defaultFundId ?? '',
      notes: rule?.notes ?? '',
    },
  });

  React.useEffect(() => {
    if (!open) {
      return;
    }

    setSubmitError(null);

    if (rule) {
      editForm.reset({
        name: rule.name,
        amount: rule.amount,
        frequency: rule.frequency,
        startDate: rule.startDate,
        endDate: rule.endDate ?? '',
        categoryId: rule.categoryId,
        defaultFundId: rule.defaultFundId ?? '',
        notes: rule.notes ?? '',
      });
    } else {
      createForm.reset({
        name: '',
        kind: 'EXPENSE',
        amount: '',
        currency: 'PEN',
        frequency: 'MONTHLY',
        startDate: getTodayLimaDateString(),
        endDate: '',
        categoryId: '',
        defaultFundId: '',
        notes: '',
      });
    }
  }, [open, rule, createForm, editForm]);

  const activeKind: CategoryKind = isEditing && rule ? rule.kind : createForm.watch('kind');
  const activeCurrency: FundCurrencyCode =
    isEditing && rule ? rule.currency : createForm.watch('currency');
  const activeStartDate = isEditing
    ? editForm.watch('startDate')
    : createForm.watch('startDate');

  const anchorDayPreview = extractAnchorDayFromDate(activeStartDate);

  const compatibleCategories = React.useMemo(
    () =>
      filterCompatibleCategories(
        categories,
        activeKind,
        isEditing && rule ? rule.categoryId : null,
      ),
    [categories, activeKind, isEditing, rule],
  );

  const compatibleFunds = React.useMemo(
    () =>
      filterCompatibleFunds(
        funds,
        activeCurrency,
        isEditing && rule ? rule.defaultFundId : null,
      ),
    [funds, activeCurrency, isEditing, rule],
  );

  const editValues = editForm.watch();
  const hasEditDiff = React.useMemo(() => {
    if (!isEditing || !rule) {
      return true;
    }
    try {
      return buildUpdateRecurringRulePayload(rule, editValues) !== null;
    } catch {
      return true;
    }
  }, [isEditing, rule, editValues]);

  const isSubmitting = isEditing
    ? editForm.formState.isSubmitting
    : createForm.formState.isSubmitting;

  const handleCreateSubmit = async (values: CreateRecurringRuleFormValues): Promise<void> => {
    setSubmitError(null);
    try {
      const payload = buildCreateRecurringRulePayload(values);
      const response = await recurringApi.createRule(payload);
      onOpenChange(false);
      await onSuccess(response.rule, 'create', response.materializedCount);
    } catch (error) {
      setSubmitError(getApiErrorMessage(error, 'No se pudo crear la regla recurrente.'));
    }
  };

  const handleEditSubmit = async (values: UpdateRecurringRuleFormValues): Promise<void> => {
    if (!rule) {
      return;
    }

    setSubmitError(null);
    const payload = buildUpdateRecurringRulePayload(rule, values);
    if (!payload) {
      onOpenChange(false);
      return;
    }

    try {
      const response = await recurringApi.updateRule(rule.id, payload);
      onOpenChange(false);
      await onSuccess(response.rule, 'edit');
    } catch (error) {
      setSubmitError(getApiErrorMessage(error, 'No se pudo actualizar la regla recurrente.'));
    }
  };

  const errors = isEditing ? editForm.formState.errors : createForm.formState.errors;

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
          {isEditing ? 'Editar regla recurrente' : 'Nueva regla recurrente'}
        </DialogTitle>
        <DialogDescription id={descriptionId}>
          {isEditing
            ? 'Actualiza los parámetros de tu obligación recurrente. El tipo y la moneda no se pueden modificar.'
            : 'Configura un ingreso o gasto periódico. El sistema materializará las ocurrencias de los próximos 60 días.'}
        </DialogDescription>
      </DialogHeader>

      {submitError ? (
        <Alert variant="destructive" className="mt-4">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      ) : null}

      <form
        onSubmit={
          isEditing
            ? editForm.handleSubmit(handleEditSubmit)
            : createForm.handleSubmit(handleCreateSubmit)
        }
        className="mt-4 space-y-4"
        noValidate
      >
        <div className="space-y-1.5">
          <Label htmlFor="recurring-rule-name">Nombre *</Label>
          <Input
            id="recurring-rule-name"
            maxLength={RECURRING_RULE_NAME_MAX_LENGTH}
            placeholder="Ej. Alquiler departamento, Sueldo mensual..."
            disabled={isSubmitting}
            {...(isEditing ? editForm.register('name') : createForm.register('name'))}
          />
          {errors.name?.message ? (
            <p className="text-xs text-destructive">{errors.name.message}</p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="recurring-rule-kind">Tipo *</Label>
            {isEditing && rule ? (
              <Input
                id="recurring-rule-kind"
                value={RECURRING_KIND_LABELS[rule.kind]}
                disabled
                readOnly
              />
            ) : (
              <select
                id="recurring-rule-kind"
                className={SELECT_CLASS_NAME}
                disabled={isSubmitting}
                {...createForm.register('kind', {
                  onChange: () => {
                    createForm.setValue('categoryId', '');
                  },
                })}
              >
                {KIND_OPTIONS.map((kindOption) => (
                  <option key={kindOption} value={kindOption}>
                    {RECURRING_KIND_LABELS[kindOption]}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="recurring-rule-currency">Moneda *</Label>
            {isEditing && rule ? (
              <Input
                id="recurring-rule-currency"
                value={RECURRING_CURRENCY_LABELS[rule.currency]}
                disabled
                readOnly
              />
            ) : (
              <select
                id="recurring-rule-currency"
                className={SELECT_CLASS_NAME}
                disabled={isSubmitting}
                {...createForm.register('currency', {
                  onChange: () => {
                    createForm.setValue('defaultFundId', '');
                  },
                })}
              >
                {CURRENCY_OPTIONS.map((currencyOption) => (
                  <option key={currencyOption} value={currencyOption}>
                    {RECURRING_CURRENCY_LABELS[currencyOption]}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="recurring-rule-amount">Monto ({activeCurrency}) *</Label>
            <Input
              id="recurring-rule-amount"
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              disabled={isSubmitting}
              {...(isEditing ? editForm.register('amount') : createForm.register('amount'))}
            />
            {errors.amount?.message ? (
              <p className="text-xs text-destructive">{errors.amount.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="recurring-rule-frequency">Frecuencia *</Label>
            <select
              id="recurring-rule-frequency"
              className={SELECT_CLASS_NAME}
              disabled={isSubmitting}
              {...(isEditing ? editForm.register('frequency') : createForm.register('frequency'))}
            >
              {RECURRING_FREQUENCIES.map((freq) => (
                <option key={freq} value={freq}>
                  {RECURRING_FREQUENCY_LABELS[freq]}
                </option>
              ))}
            </select>
            {errors.frequency?.message ? (
              <p className="text-xs text-destructive">{errors.frequency.message}</p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="recurring-rule-start-date">Fecha de inicio *</Label>
            <Input
              id="recurring-rule-start-date"
              type="date"
              disabled={isSubmitting}
              {...(isEditing ? editForm.register('startDate') : createForm.register('startDate'))}
            />
            {errors.startDate?.message ? (
              <p className="text-xs text-destructive">{errors.startDate.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="recurring-rule-end-date">Fecha de fin (opcional)</Label>
            <Input
              id="recurring-rule-end-date"
              type="date"
              disabled={isSubmitting}
              {...(isEditing ? editForm.register('endDate') : createForm.register('endDate'))}
            />
            {errors.endDate?.message ? (
              <p className="text-xs text-destructive">{errors.endDate.message}</p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-md border border-border bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Día ancla calculado por el sistema:{' '}
            <strong className="text-foreground">
              {anchorDayPreview ? `Día ${anchorDayPreview}` : '—'}
            </strong>{' '}
            (derivado automáticamente de la fecha de inicio).
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="recurring-rule-category">Categoría *</Label>
            <select
              id="recurring-rule-category"
              className={SELECT_CLASS_NAME}
              disabled={isSubmitting}
              {...(isEditing ? editForm.register('categoryId') : createForm.register('categoryId'))}
            >
              <option value="">Selecciona una categoría</option>
              {compatibleCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                  {cat.isArchived ? ' (Archivada)' : ''}
                </option>
              ))}
            </select>
            {errors.categoryId?.message ? (
              <p className="text-xs text-destructive">{errors.categoryId.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="recurring-rule-fund">Fondo sugerido (opcional)</Label>
            <select
              id="recurring-rule-fund"
              className={SELECT_CLASS_NAME}
              disabled={isSubmitting}
              {...(isEditing
                ? editForm.register('defaultFundId')
                : createForm.register('defaultFundId'))}
            >
              <option value="">Sin fondo predeterminado</option>
              {compatibleFunds.map((fund) => (
                <option key={fund.id} value={fund.id}>
                  {fund.name} ({fund.currency})
                  {fund.isArchived ? ' (Archivado)' : ''}
                </option>
              ))}
            </select>
            {errors.defaultFundId?.message ? (
              <p className="text-xs text-destructive">{errors.defaultFundId.message}</p>
            ) : null}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="recurring-rule-notes">Notas (opcional)</Label>
          <textarea
            id="recurring-rule-notes"
            maxLength={RECURRING_NOTES_MAX_LENGTH}
            className={TEXTAREA_CLASS_NAME}
            placeholder="Detalles adicionales de referencia..."
            disabled={isSubmitting}
            {...(isEditing ? editForm.register('notes') : createForm.register('notes'))}
          />
          {errors.notes?.message ? (
            <p className="text-xs text-destructive">{errors.notes.message}</p>
          ) : null}
        </div>

        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting || (isEditing && !hasEditDiff)}>
            {isSubmitting
              ? 'Guardando...'
              : isEditing
                ? 'Guardar cambios'
                : 'Crear regla'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
