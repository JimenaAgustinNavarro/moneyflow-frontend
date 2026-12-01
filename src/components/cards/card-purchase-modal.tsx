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
import {
  filterActiveExpenseCategories,
  splitInstallmentAmountsBigInt,
} from '@/lib/cards-helpers';
import {
  buildCardPurchaseFingerprint,
  buildRecordCardPurchasePayload,
  CARD_DESCRIPTION_MAX_LENGTH,
  CARD_INSTALLMENTS_MAX,
  CARD_INSTALLMENTS_MIN,
  CARD_NOTES_MAX_LENGTH,
  createRecordCardPurchaseSchema,
  type RecordCardPurchaseFormValues,
} from '@/lib/cards-schemas';
import { getTodayLimaDateString } from '@/lib/formatters';
import {
  compareMoney,
  formatCurrency,
  isPositiveMoneyString,
  normalizeMoney,
} from '@/lib/money';
import { useIdempotencyKey } from '@/lib/use-idempotency-key';
import type { CardView, RecordCardPurchaseResponse } from '@/types/cards';
import type { CategoryView } from '@/types/categories';

export interface CardPurchaseModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card: CardView | null;
  categories: readonly CategoryView[];
  onSuccess: () => void | Promise<void>;
}

const SELECT_CLASS_NAME =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50';

const TEXTAREA_CLASS_NAME =
  'flex min-h-[72px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50';

const INSTALLMENT_OPTIONS = Array.from(
  { length: CARD_INSTALLMENTS_MAX - CARD_INSTALLMENTS_MIN + 1 },
  (_, index) => CARD_INSTALLMENTS_MIN + index,
);

function formatInstallmentPreviewSummary(
  amounts: readonly string[],
  currency: CardView['currency'],
): string {
  if (amounts.length === 0) {
    return '';
  }

  const firstAmount = amounts[0];
  const firstCount = amounts.filter((item) => item === firstAmount).length;

  if (firstCount === amounts.length) {
    return `${amounts.length} cuotas iguales de ${formatCurrency(firstAmount, currency)}`;
  }

  const restAmount = amounts[amounts.length - 1];
  const restCount = amounts.length - firstCount;
  return `${firstCount} cuota(s) de ${formatCurrency(firstAmount, currency)} + ${restCount} cuota(s) de ${formatCurrency(restAmount, currency)}`;
}

export function CardPurchaseModal({
  open,
  onOpenChange,
  card,
  categories,
  onSuccess,
}: CardPurchaseModalProps): React.JSX.Element {
  const titleId = React.useId();
  const descriptionId = React.useId();

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const isSubmittingRef = React.useRef(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [confirmationResult, setConfirmationResult] =
    React.useState<RecordCardPurchaseResponse | null>(null);

  const { getOrCreateKey, invalidateKey, rotateKey } = useIdempotencyKey();

  const expenseCategories = React.useMemo(
    () => filterActiveExpenseCategories(categories),
    [categories],
  );

  const schema = React.useMemo(
    () => createRecordCardPurchaseSchema(card?.availableCredit ?? '0.00'),
    [card?.availableCredit],
  );

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<RecordCardPurchaseFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      categoryId: expenseCategories[0]?.id ?? '',
      amount: '',
      installments: '1',
      occurredOn: getTodayLimaDateString(),
      description: '',
      notes: '',
    },
  });

  const prevOpenRef = React.useRef(false);
  const prevCardIdRef = React.useRef<string | null>(null);
  const categoriesRef = React.useRef(categories);
  categoriesRef.current = categories;

  React.useEffect(() => {
    const wasOpen = prevOpenRef.current;
    const prevCardId = prevCardIdRef.current;
    const currentCardId = card?.id ?? null;

    if (open && card) {
      const isOpening = !wasOpen;
      const cardChanged = prevCardId !== currentCardId;

      if (isOpening || cardChanged) {
        const activeExpense = filterActiveExpenseCategories(categoriesRef.current);
        reset({
          categoryId: activeExpense[0]?.id ?? '',
          amount: '',
          installments: '1',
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

  const watchedAmount = watch('amount');
  const watchedInstallments = watch('installments');

  const purchasePreview = React.useMemo(() => {
    if (!card) {
      return null;
    }

    const trimmedAmount = watchedAmount.trim();
    const parsedInstallments = /^\d+$/.test(watchedInstallments.trim())
      ? Number.parseInt(watchedInstallments.trim(), 10)
      : 1;

    if (!isPositiveMoneyString(trimmedAmount)) {
      return null;
    }

    const normalizedAmount = normalizeMoney(trimmedAmount);
    const exceedsAvailableCredit = compareMoney(normalizedAmount, card.availableCredit) > 0;

    let belowMinPerInstallment = false;
    let installmentAmounts: string[] = [];

    if (parsedInstallments >= CARD_INSTALLMENTS_MIN && parsedInstallments <= CARD_INSTALLMENTS_MAX) {
      try {
        installmentAmounts = splitInstallmentAmountsBigInt(normalizedAmount, parsedInstallments);
      } catch {
        belowMinPerInstallment = true;
      }
    }

    return {
      normalizedAmount,
      parsedInstallments,
      exceedsAvailableCredit,
      belowMinPerInstallment,
      installmentAmounts,
    };
  }, [card, watchedAmount, watchedInstallments]);

  const onSubmit = async (values: RecordCardPurchaseFormValues): Promise<void> => {
    if (!card || isSubmittingRef.current || isSubmitting) {
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const payload = buildRecordCardPurchasePayload(values);
      const fingerprint = buildCardPurchaseFingerprint(card.id, payload);
      const idempotencyKey = getOrCreateKey(fingerprint);

      const response = await cardsApi.recordPurchase(card.id, payload, {
        idempotencyKey,
      });

      setConfirmationResult(response);
      rotateKey();
      await onSuccess();
    } catch (error) {
      setSubmitError(
        getApiErrorMessage(error, 'No se pudo registrar la compra. Inténtalo nuevamente.', {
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
    purchasePreview?.exceedsAvailableCredit || purchasePreview?.belowMinPerInstallment,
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
        <DialogTitle id={titleId}>Registrar compra con tarjeta</DialogTitle>
        <DialogDescription id={descriptionId}>
          {card.name} · Crédito disponible:{' '}
          {formatCurrency(card.availableCredit, card.currency)}
        </DialogDescription>
      </DialogHeader>

      {confirmationResult ? (
        <div className="mt-4 space-y-4" data-testid="card-purchase-confirmation">
          <Alert className="border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <AlertTitle>Compra registrada</AlertTitle>
            <AlertDescription className="space-y-1">
              <p>
                Nueva deuda:{' '}
                <strong>
                  {formatCurrency(
                    confirmationResult.card.currentDebt,
                    confirmationResult.card.currency,
                  )}
                </strong>
              </p>
              <p>
                Crédito disponible:{' '}
                <strong>
                  {formatCurrency(
                    confirmationResult.card.availableCredit,
                    confirmationResult.card.currency,
                  )}
                </strong>
              </p>
              <p>
                Cuotas generadas: <strong>{confirmationResult.installments.length}</strong>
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
            <Alert variant="destructive" data-testid="card-purchase-submit-error">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          {expenseCategories.length === 0 ? (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="space-y-2">
                <p>No tienes categorías de gasto activas para registrar compras.</p>
                <Link
                  href="/categories"
                  className="inline-flex items-center gap-1 font-medium underline underline-offset-4"
                >
                  <span>Ir a Categorías para crear o activar una</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </AlertDescription>
            </Alert>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="card-purchase-category">Categoría de gasto *</Label>
                <select
                  id="card-purchase-category"
                  className={SELECT_CLASS_NAME}
                  disabled={isSubmitting}
                  {...register('categoryId')}
                >
                  {expenseCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                {errors.categoryId?.message ? (
                  <p className="text-xs text-destructive">{errors.categoryId.message}</p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="card-purchase-amount">Monto ({card.currency}) *</Label>
                  <Input
                    id="card-purchase-amount"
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
                  <Label htmlFor="card-purchase-installments">Cuotas *</Label>
                  <select
                    id="card-purchase-installments"
                    className={SELECT_CLASS_NAME}
                    disabled={isSubmitting}
                    {...register('installments')}
                  >
                    {INSTALLMENT_OPTIONS.map((count) => (
                      <option key={count} value={String(count)}>
                        {count === 1 ? '1 cuota (sin cuotas)' : `${count} cuotas`}
                      </option>
                    ))}
                  </select>
                  {errors.installments?.message ? (
                    <p className="text-xs text-destructive">{errors.installments.message}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="card-purchase-date">Fecha de compra *</Label>
                  <Input
                    id="card-purchase-date"
                    type="date"
                    disabled={isSubmitting}
                    {...register('occurredOn')}
                  />
                  {errors.occurredOn?.message ? (
                    <p className="text-xs text-destructive">{errors.occurredOn.message}</p>
                  ) : null}
                </div>
              </div>

              {purchasePreview?.exceedsAvailableCredit ? (
                <Alert variant="destructive" data-testid="card-purchase-overlimit-alert">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    El monto supera el crédito disponible (
                    {formatCurrency(card.availableCredit, card.currency)}).
                  </AlertDescription>
                </Alert>
              ) : null}

              {purchasePreview?.belowMinPerInstallment ? (
                <Alert variant="destructive" data-testid="card-purchase-min-installment-alert">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    El monto debe ser de al menos 0.01 por cada cuota.
                  </AlertDescription>
                </Alert>
              ) : null}

              {purchasePreview &&
              !purchasePreview.belowMinPerInstallment &&
              purchasePreview.parsedInstallments > 1 &&
              purchasePreview.installmentAmounts.length > 1 ? (
                <div
                  className="rounded-md border border-border bg-secondary/40 px-3 py-2 text-xs"
                  data-testid="card-purchase-installments-preview"
                >
                  <span className="text-muted-foreground">Prorrateo estimado: </span>
                  <strong className="text-foreground">
                    {formatInstallmentPreviewSummary(
                      purchasePreview.installmentAmounts,
                      card.currency,
                    )}
                  </strong>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="card-purchase-description">Descripción *</Label>
                <Input
                  id="card-purchase-description"
                  maxLength={CARD_DESCRIPTION_MAX_LENGTH}
                  placeholder="Ej. Compra en supermercado"
                  disabled={isSubmitting}
                  {...register('description')}
                />
                {errors.description?.message ? (
                  <p className="text-xs text-destructive">{errors.description.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="card-purchase-notes">Notas (opcional)</Label>
                <textarea
                  id="card-purchase-notes"
                  maxLength={CARD_NOTES_MAX_LENGTH}
                  className={TEXTAREA_CLASS_NAME}
                  placeholder="Detalle o referencia de la compra..."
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
            {expenseCategories.length > 0 ? (
              <Button
                type="submit"
                disabled={isSubmitting || isSubmitBlockedByPreview}
                className="gap-2"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                <span>{isSubmitting ? 'Procesando...' : 'Registrar compra'}</span>
              </Button>
            ) : null}
          </DialogFooter>
        </form>
      )}
    </Dialog>
  );
}
