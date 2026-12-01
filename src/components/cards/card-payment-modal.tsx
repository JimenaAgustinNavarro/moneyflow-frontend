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
import { cardsApi } from '@/lib/cards-api';
import { filterCompatibleCardFunds } from '@/lib/cards-helpers';
import {
  buildCardPaymentFingerprint,
  buildRecordCardPaymentPayload,
  CARD_DESCRIPTION_MAX_LENGTH,
  CARD_NOTES_MAX_LENGTH,
  createRecordCardPaymentSchema,
  type RecordCardPaymentFormValues,
} from '@/lib/cards-schemas';
import { getTodayLimaDateString } from '@/lib/formatters';
import {
  compareMoney,
  formatCurrency,
  isNegativeMoney,
  isPositiveMoneyString,
  normalizeMoney,
  subMoney,
} from '@/lib/money';
import { useIdempotencyKey } from '@/lib/use-idempotency-key';
import type { CardView, RecordCardPaymentResponse } from '@/types/cards';
import type { FundView } from '@/types/funds';

export interface CardPaymentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card: CardView | null;
  funds: readonly FundView[];
  onSuccess: () => void | Promise<void>;
}

const SELECT_CLASS_NAME =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50';

const TEXTAREA_CLASS_NAME =
  'flex min-h-[72px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50';

export function CardPaymentModal({
  open,
  onOpenChange,
  card,
  funds,
  onSuccess,
}: CardPaymentModalProps): React.JSX.Element {
  const titleId = React.useId();
  const descriptionId = React.useId();

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const isSubmittingRef = React.useRef(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [confirmationResult, setConfirmationResult] =
    React.useState<RecordCardPaymentResponse | null>(null);

  const { getOrCreateKey, invalidateKey, rotateKey } = useIdempotencyKey();

  const compatibleFunds = React.useMemo(
    () => (card ? filterCompatibleCardFunds(funds, card.currency) : []),
    [funds, card],
  );

  const schema = React.useMemo(
    () => createRecordCardPaymentSchema(card?.currentDebt ?? '0.00'),
    [card?.currentDebt],
  );

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<RecordCardPaymentFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fundId: compatibleFunds[0]?.id ?? '',
      amount: card?.currentDebt ?? '',
      occurredOn: getTodayLimaDateString(),
      description: '',
      notes: '',
    },
  });

  const prevOpenRef = React.useRef(false);
  const prevCardIdRef = React.useRef<string | null>(null);
  const fundsRef = React.useRef(funds);
  fundsRef.current = funds;

  React.useEffect(() => {
    const wasOpen = prevOpenRef.current;
    const prevCardId = prevCardIdRef.current;
    const currentCardId = card?.id ?? null;

    if (open && card) {
      const isOpening = !wasOpen;
      const cardChanged = prevCardId !== currentCardId;

      if (isOpening || cardChanged) {
        const nextCompatibleFunds = filterCompatibleCardFunds(fundsRef.current, card.currency);
        reset({
          fundId: nextCompatibleFunds[0]?.id ?? '',
          amount: card.currentDebt,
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
    prevCardIdRef.current = open ? currentCardId : null;
  }, [open, card, reset, invalidateKey]);

  const selectedFundId = watch('fundId');
  const watchedAmount = watch('amount');

  const selectedFund = React.useMemo(
    () => compatibleFunds.find((fund) => fund.id === selectedFundId) ?? null,
    [compatibleFunds, selectedFundId],
  );

  const paymentPreview = React.useMemo(() => {
    if (!card || !selectedFund || !isPositiveMoneyString(watchedAmount.trim())) {
      return null;
    }

    const normalized = normalizeMoney(watchedAmount.trim());
    const projectedFundBalance = subMoney(selectedFund.balance, normalized);
    const projectedCardDebt = subMoney(card.currentDebt, normalized);
    const exceedsDebt = compareMoney(normalized, card.currentDebt) > 0;
    const wouldOverdraft = !selectedFund.allowNegativeBalance && isNegativeMoney(projectedFundBalance);

    return {
      projectedFundBalance,
      projectedCardDebt,
      exceedsDebt,
      wouldOverdraft,
    };
  }, [card, selectedFund, watchedAmount]);

  const onSubmit = async (values: RecordCardPaymentFormValues): Promise<void> => {
    if (!card || isSubmittingRef.current || isSubmitting) {
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const payload = buildRecordCardPaymentPayload(values);
      const fingerprint = buildCardPaymentFingerprint(card.id, payload);
      const idempotencyKey = getOrCreateKey(fingerprint);

      const response = await cardsApi.recordPayment(card.id, payload, {
        idempotencyKey,
      });

      setConfirmationResult(response);
      rotateKey();
      await onSuccess();
    } catch (error) {
      setSubmitError(
        getApiErrorMessage(error, 'No se pudo registrar el pago. Inténtalo nuevamente.', {
          domain: 'cards',
        }),
      );
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (!card) {
    return <></>;
  }

  const isSubmitBlockedByPreview = Boolean(
    paymentPreview?.exceedsDebt || paymentPreview?.wouldOverdraft,
  );

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      titleId={titleId}
      descriptionId={descriptionId}
      closeDisabled={isSubmitting}
    >
      <DialogHeader>
        <DialogTitle id={titleId}>Registrar pago de tarjeta</DialogTitle>
        <DialogDescription id={descriptionId}>
          {card.name} · Deuda actual: {formatCurrency(card.currentDebt, card.currency)}
        </DialogDescription>
      </DialogHeader>

      {confirmationResult ? (
        <div className="mt-4 space-y-4" data-testid="card-payment-confirmation">
          <Alert className="border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <AlertTitle>Pago registrado</AlertTitle>
            <AlertDescription className="space-y-1">
              <p>
                Nueva deuda de tarjeta:{' '}
                <strong>
                  {formatCurrency(
                    confirmationResult.card.currentDebt,
                    confirmationResult.card.currency,
                  )}
                </strong>
              </p>
              <p>
                Saldo final del fondo:{' '}
                <strong>
                  {formatCurrency(
                    confirmationResult.fundBalanceAfter,
                    confirmationResult.card.currency,
                  )}
                </strong>
              </p>
              <Link
                href={`/transactions/${encodeURIComponent(confirmationResult.transaction.id)}`}
                onClick={() => onOpenChange(false)}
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
            <Alert variant="destructive" data-testid="card-payment-submit-error">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          {compatibleFunds.length === 0 ? (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="space-y-2">
                <p>No tienes fondos activos en {card.currency} para pagar esta tarjeta.</p>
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
                <Label htmlFor="card-payment-fund">Fondo de origen ({card.currency}) *</Label>
                <select
                  id="card-payment-fund"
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
                  <Label htmlFor="card-payment-amount">Monto ({card.currency}) *</Label>
                  <Input
                    id="card-payment-amount"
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
                  <Label htmlFor="card-payment-date">Fecha de pago *</Label>
                  <Input
                    id="card-payment-date"
                    type="date"
                    disabled={isSubmitting}
                    {...register('occurredOn')}
                  />
                  {errors.occurredOn?.message ? (
                    <p className="text-xs text-destructive">{errors.occurredOn.message}</p>
                  ) : null}
                </div>
              </div>

              {paymentPreview && selectedFund ? (
                <div
                  className="space-y-1 rounded-md border border-border bg-secondary/40 px-3 py-2 text-xs"
                  data-testid="card-payment-preview"
                >
                  <p>
                    <span className="text-muted-foreground">
                      Saldo proyectado en {selectedFund.name}:{' '}
                    </span>
                    <strong
                      className={
                        paymentPreview.wouldOverdraft ? 'text-destructive' : 'text-foreground'
                      }
                    >
                      {formatCurrency(paymentPreview.projectedFundBalance, selectedFund.currency)}
                    </strong>
                  </p>
                  {!paymentPreview.exceedsDebt ? (
                    <p>
                      <span className="text-muted-foreground">Deuda proyectada de tarjeta: </span>
                      <strong className="text-foreground">
                        {formatCurrency(paymentPreview.projectedCardDebt, card.currency)}
                      </strong>
                    </p>
                  ) : null}
                </div>
              ) : null}

              {paymentPreview?.exceedsDebt ? (
                <Alert variant="destructive" data-testid="card-payment-overdebt-alert">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    El monto del pago supera la deuda actual (
                    {formatCurrency(card.currentDebt, card.currency)}).
                  </AlertDescription>
                </Alert>
              ) : null}

              {paymentPreview?.wouldOverdraft ? (
                <Alert variant="destructive" data-testid="card-payment-overdraft-alert">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    El monto supera el saldo disponible y este fondo no permite saldo negativo.
                  </AlertDescription>
                </Alert>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="card-payment-description">Descripción (opcional)</Label>
                <Input
                  id="card-payment-description"
                  maxLength={CARD_DESCRIPTION_MAX_LENGTH}
                  placeholder={`Pago ${card.name}`}
                  disabled={isSubmitting}
                  {...register('description')}
                />
                {errors.description?.message ? (
                  <p className="text-xs text-destructive">{errors.description.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="card-payment-notes">Notas (opcional)</Label>
                <textarea
                  id="card-payment-notes"
                  maxLength={CARD_NOTES_MAX_LENGTH}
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
                disabled={isSubmitting || isSubmitBlockedByPreview}
                className="gap-2"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                <span>{isSubmitting ? 'Procesando...' : 'Registrar pago'}</span>
              </Button>
            ) : null}
          </DialogFooter>
        </form>
      )}
    </Dialog>
  );
}
