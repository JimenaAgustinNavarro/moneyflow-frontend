'use client';

import * as React from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, AlertTriangle, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
import { formatDate, getTodayLimaDateString } from '@/lib/formatters';
import {
  addMoney,
  formatCurrency,
  isNegativeMoney,
  isPositiveMoneyString,
  normalizeMoney,
  subMoney,
} from '@/lib/money';
import { recurringApi } from '@/lib/recurring-api';
import {
  filterCompatibleFunds,
  resolveDefaultFundForOccurrence,
} from '@/lib/recurring-helpers';
import {
  buildPayRecurringFingerprint,
  buildPayRecurringOccurrencePayload,
  payRecurringOccurrenceSchema,
  RECURRING_DESCRIPTION_MAX_LENGTH,
  RECURRING_NOTES_MAX_LENGTH,
  type PayRecurringOccurrenceFormValues,
} from '@/lib/recurring-schemas';
import { useIdempotencyKey } from '@/lib/use-idempotency-key';
import type { FundView } from '@/types/funds';
import type {
  PayRecurringOccurrenceResponse,
  RecurringOccurrenceView,
} from '@/types/recurring';

export interface PayOccurrenceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  occurrence: RecurringOccurrenceView | null;
  funds: readonly FundView[];
  onSuccess: () => void | Promise<void>;
}

const SELECT_CLASS_NAME =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50';

const TEXTAREA_CLASS_NAME =
  'flex min-h-[72px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50';

export function PayOccurrenceModal({
  open,
  onOpenChange,
  occurrence,
  funds,
  onSuccess,
}: PayOccurrenceModalProps): React.JSX.Element {
  const titleId = React.useId();
  const descriptionId = React.useId();

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const isSubmittingRef = React.useRef(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [confirmationResult, setConfirmationResult] =
    React.useState<PayRecurringOccurrenceResponse | null>(null);

  const { getOrCreateKey, invalidateKey, rotateKey } = useIdempotencyKey();

  const compatibleFunds = React.useMemo(
    () => (occurrence ? filterCompatibleFunds(funds, occurrence.currency) : []),
    [funds, occurrence],
  );

  const defaultFundId = React.useMemo(
    () =>
      occurrence
        ? resolveDefaultFundForOccurrence(funds, occurrence.currency, occurrence.defaultFundId)
        : '',
    [funds, occurrence],
  );

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<PayRecurringOccurrenceFormValues>({
    resolver: zodResolver(payRecurringOccurrenceSchema),
    defaultValues: {
      fundId: defaultFundId,
      amount: occurrence?.expectedAmount ?? '',
      occurredOn: getTodayLimaDateString(),
      description: '',
      notes: '',
    },
  });

  const prevOpenRef = React.useRef(false);
  const prevOccurrenceIdRef = React.useRef<string | null>(null);
  const fundsRef = React.useRef(funds);
  fundsRef.current = funds;

  React.useEffect(() => {
    const wasOpen = prevOpenRef.current;
    const prevOccurrenceId = prevOccurrenceIdRef.current;
    const currentOccurrenceId = occurrence?.id ?? null;

    if (open && occurrence) {
      const isOpening = !wasOpen;
      const occurrenceChanged = prevOccurrenceId !== currentOccurrenceId;

      if (isOpening || occurrenceChanged) {
        reset({
          fundId: resolveDefaultFundForOccurrence(
            fundsRef.current,
            occurrence.currency,
            occurrence.defaultFundId,
          ),
          amount: occurrence.expectedAmount,
          occurredOn: getTodayLimaDateString(),
          description: '',
          notes: '',
        });
        setSubmitError(null);
        setConfirmationResult(null);
        setIsSubmitting(false);
        isSubmittingRef.current = false;
        invalidateKey();
      }
    } else if (!open && wasOpen) {
      invalidateKey();
    }

    prevOpenRef.current = open;
    prevOccurrenceIdRef.current = open ? currentOccurrenceId : null;
  }, [open, occurrence, reset, invalidateKey]);

  const selectedFundId = watch('fundId');
  const watchedAmount = watch('amount');

  const selectedFund = React.useMemo(
    () => compatibleFunds.find((f) => f.id === selectedFundId) ?? null,
    [compatibleFunds, selectedFundId],
  );

  const balancePreview = React.useMemo(() => {
    if (!occurrence || !selectedFund || !isPositiveMoneyString(watchedAmount.trim())) {
      return null;
    }

    const normalized = normalizeMoney(watchedAmount.trim());
    const projectedBalance =
      occurrence.kind === 'INCOME'
        ? addMoney(selectedFund.balance, normalized)
        : subMoney(selectedFund.balance, normalized);

    const wouldOverdraft =
      occurrence.kind === 'EXPENSE' &&
      !selectedFund.allowNegativeBalance &&
      isNegativeMoney(projectedBalance);

    return {
      projectedBalance,
      wouldOverdraft,
    };
  }, [occurrence, selectedFund, watchedAmount]);

  const onSubmit = async (values: PayRecurringOccurrenceFormValues): Promise<void> => {
    if (!occurrence || isSubmittingRef.current || isSubmitting) {
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const payload = buildPayRecurringOccurrencePayload(values);
      const fingerprint = buildPayRecurringFingerprint(occurrence.id, payload);
      const idempotencyKey = getOrCreateKey(fingerprint);

      const response = await recurringApi.payOccurrence(occurrence.id, payload, {
        idempotencyKey,
      });

      setConfirmationResult(response);
      rotateKey();
      await onSuccess();
    } catch (error) {
      setSubmitError(
        getApiErrorMessage(error, 'No se pudo registrar el pago. Inténtalo nuevamente.', {
          domain: 'recurring',
        }),
      );
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (!occurrence) {
    return <></>;
  }

  const actionLabel = occurrence.kind === 'INCOME' ? 'Registrar cobro' : 'Registrar pago';

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      titleId={titleId}
      descriptionId={descriptionId}
      closeDisabled={isSubmitting}
    >
      <DialogHeader>
        <DialogTitle id={titleId}>{actionLabel}</DialogTitle>
        <DialogDescription id={descriptionId}>
          {occurrence.ruleName} · Programado para {formatDate(occurrence.scheduledDate)} (
          {formatCurrency(occurrence.expectedAmount, occurrence.currency)})
        </DialogDescription>
      </DialogHeader>

      {confirmationResult ? (
        <div className="mt-4 space-y-4">
          <Alert className="border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <AlertTitle>Operación registrada</AlertTitle>
            <AlertDescription className="space-y-1">
              <p>
                Nuevo saldo del fondo:{' '}
                <strong>
                  {formatCurrency(confirmationResult.fundBalanceAfter, occurrence.currency)}
                </strong>
              </p>
              <Link
                href={`/transactions/${encodeURIComponent(confirmationResult.transaction.id)}`}
                className="inline-flex items-center gap-1 font-medium underline underline-offset-4"
              >
                <span>Ver movimiento</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </AlertDescription>
          </Alert>

          <DialogFooter>
            <Button type="button" onClick={() => onOpenChange(false)}>
              Cerrar
            </Button>
          </DialogFooter>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4" noValidate>
          {submitError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          {compatibleFunds.length === 0 ? (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="space-y-2">
                <p>
                  No tienes fondos activos en {occurrence.currency} para registrar esta operación.
                </p>
                <Link
                  href="/funds"
                  className="inline-flex items-center gap-1 font-medium underline underline-offset-4"
                >
                  <span>Ir a Fondos para crear o activar uno</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </AlertDescription>
            </Alert>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="pay-occurrence-fund">Fondo ({occurrence.currency}) *</Label>
                <select
                  id="pay-occurrence-fund"
                  className={SELECT_CLASS_NAME}
                  disabled={isSubmitting}
                  {...register('fundId')}
                >
                  {compatibleFunds.map((fund) => (
                    <option key={fund.id} value={fund.id}>
                      {fund.name} — Saldo: {formatCurrency(fund.balance, fund.currency)}
                    </option>
                  ))}
                </select>
                {errors.fundId?.message ? (
                  <p className="text-xs text-destructive">{errors.fundId.message}</p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="pay-occurrence-amount">Monto ({occurrence.currency}) *</Label>
                  <Input
                    id="pay-occurrence-amount"
                    type="text"
                    inputMode="decimal"
                    placeholder="0.00"
                    disabled={isSubmitting}
                    {...register('amount')}
                  />
                  {errors.amount?.message ? (
                    <p className="text-xs text-destructive">{errors.amount.message}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pay-occurrence-date">Fecha de operación *</Label>
                  <Input
                    id="pay-occurrence-date"
                    type="date"
                    disabled={isSubmitting}
                    {...register('occurredOn')}
                  />
                  {errors.occurredOn?.message ? (
                    <p className="text-xs text-destructive">{errors.occurredOn.message}</p>
                  ) : null}
                </div>
              </div>

              {balancePreview && selectedFund ? (
                <div className="rounded-md border border-border bg-secondary/40 px-3 py-2 text-xs">
                  <span className="text-muted-foreground">Saldo proyectado en {selectedFund.name}: </span>
                  <strong
                    className={
                      balancePreview.wouldOverdraft ? 'text-destructive' : 'text-foreground'
                    }
                  >
                    {formatCurrency(balancePreview.projectedBalance, selectedFund.currency)}
                  </strong>
                </div>
              ) : null}

              {balancePreview?.wouldOverdraft ? (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    El monto supera el saldo disponible y este fondo no permite saldo negativo.
                  </AlertDescription>
                </Alert>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="pay-occurrence-description">Descripción (opcional)</Label>
                <Input
                  id="pay-occurrence-description"
                  maxLength={RECURRING_DESCRIPTION_MAX_LENGTH}
                  placeholder={occurrence.ruleName}
                  disabled={isSubmitting}
                  {...register('description')}
                />
                {errors.description?.message ? (
                  <p className="text-xs text-destructive">{errors.description.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pay-occurrence-notes">Notas (opcional)</Label>
                <textarea
                  id="pay-occurrence-notes"
                  maxLength={RECURRING_NOTES_MAX_LENGTH}
                  className={TEXTAREA_CLASS_NAME}
                  placeholder="Referencia o comentario del pago..."
                  disabled={isSubmitting}
                  {...register('notes')}
                />
                {errors.notes?.message ? (
                  <p className="text-xs text-destructive">{errors.notes.message}</p>
                ) : null}
              </div>
            </>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            {compatibleFunds.length > 0 ? (
              <Button
                type="submit"
                disabled={isSubmitting || Boolean(balancePreview?.wouldOverdraft)}
                className="gap-2"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                <span>{isSubmitting ? 'Procesando...' : actionLabel}</span>
              </Button>
            ) : null}
          </DialogFooter>
        </form>
      )}
    </Dialog>
  );
}
