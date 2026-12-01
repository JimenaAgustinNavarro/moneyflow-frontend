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
import { cardsApi } from '@/lib/cards-api';
import {
  buildCreateCardPayload,
  buildUpdateCardPayload,
  CARD_CURRENCIES,
  CARD_CURRENCY_LABELS,
  CARD_ISSUER_MAX_LENGTH,
  CARD_NAME_MAX_LENGTH,
  createCardSchema,
  createUpdateCardSchema,
  type CreateCardFormValues,
  type UpdateCardFormValues,
} from '@/lib/cards-schemas';
import { formatCurrency } from '@/lib/money';
import type { CardView } from '@/types/cards';

export interface CardFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card?: CardView | null;
  onSuccess: (savedCard: CardView, mode: 'create' | 'edit') => void | Promise<void>;
}

const SELECT_CLASS_NAME =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50';

export function CardFormModal({
  open,
  onOpenChange,
  card,
  onSuccess,
}: CardFormModalProps): React.JSX.Element {
  const isEditing = Boolean(card);
  const titleId = React.useId();
  const descriptionId = React.useId();

  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const createForm = useForm<CreateCardFormValues>({
    resolver: zodResolver(createCardSchema),
    defaultValues: {
      name: '',
      currency: 'PEN',
      creditLimit: '',
      billingCloseDay: '20',
      paymentDueDay: '5',
      issuer: '',
      lastFour: '',
    },
  });

  const editSchema = React.useMemo(
    () => createUpdateCardSchema(card?.currentDebt ?? '0.00'),
    [card?.currentDebt],
  );

  const editForm = useForm<UpdateCardFormValues>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      name: card?.name ?? '',
      creditLimit: card?.creditLimit ?? '',
      billingCloseDay: card ? String(card.billingCloseDay) : '20',
      paymentDueDay: card ? String(card.paymentDueDay) : '5',
      issuer: card?.issuer ?? '',
      lastFour: card?.lastFour ?? '',
    },
  });

  const prevOpenRef = React.useRef(false);
  const prevCardIdRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    const wasOpen = prevOpenRef.current;
    const prevCardId = prevCardIdRef.current;
    const currentCardId = card?.id ?? null;

    if (open) {
      const isOpening = !wasOpen;
      const cardChanged = prevCardId !== currentCardId;

      if (isOpening || cardChanged) {
        setSubmitError(null);
        if (card) {
          editForm.reset({
            name: card.name,
            creditLimit: card.creditLimit,
            billingCloseDay: String(card.billingCloseDay),
            paymentDueDay: String(card.paymentDueDay),
            issuer: card.issuer ?? '',
            lastFour: card.lastFour ?? '',
          });
        } else {
          createForm.reset({
            name: '',
            currency: 'PEN',
            creditLimit: '',
            billingCloseDay: '20',
            paymentDueDay: '5',
            issuer: '',
            lastFour: '',
          });
        }
      }
    }

    prevOpenRef.current = open;
    prevCardIdRef.current = open ? currentCardId : null;
  }, [open, card, createForm, editForm]);

  const isSubmitting = isEditing
    ? editForm.formState.isSubmitting
    : createForm.formState.isSubmitting;

  const handleCreateSubmit = async (values: CreateCardFormValues): Promise<void> => {
    setSubmitError(null);
    try {
      const payload = buildCreateCardPayload(values);
      const response = await cardsApi.create(payload);
      onOpenChange(false);
      await onSuccess(response.card, 'create');
    } catch (error) {
      setSubmitError(
        getApiErrorMessage(error, 'No se pudo crear la tarjeta de crédito.', { domain: 'cards' }),
      );
    }
  };

  const handleEditSubmit = async (values: UpdateCardFormValues): Promise<void> => {
    if (!card) {
      return;
    }

    setSubmitError(null);
    const payload = buildUpdateCardPayload(card, values);
    if (!payload) {
      onOpenChange(false);
      return;
    }

    try {
      const response = await cardsApi.update(card.id, payload);
      onOpenChange(false);
      await onSuccess(response.card, 'edit');
    } catch (error) {
      setSubmitError(
        getApiErrorMessage(error, 'No se pudo actualizar la tarjeta de crédito.', {
          domain: 'cards',
        }),
      );
    }
  };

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
          {isEditing ? 'Editar tarjeta de crédito' : 'Nueva tarjeta de crédito'}
        </DialogTitle>
        <DialogDescription id={descriptionId}>
          {isEditing
            ? 'Actualiza los datos de la tarjeta. La moneda y la deuda actual son inmutables.'
            : 'Registra una tarjeta de crédito para controlar su línea, ciclos de cierre y pagos.'}
        </DialogDescription>
      </DialogHeader>

      {submitError && (
        <Alert variant="destructive" className="mb-4" data-testid="card-form-error">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      )}

      {isEditing && card ? (
        <form onSubmit={editForm.handleSubmit(handleEditSubmit)} className="space-y-4" noValidate>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-secondary/30 p-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Moneda (inmutable):</span>
              <Badge variant="outline">{card.currency}</Badge>
            </div>
            <div className="text-muted-foreground">
              Deuda actual:{' '}
              <strong className="text-foreground">
                {formatCurrency(card.currentDebt, card.currency)}
              </strong>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-card-name">Nombre de la tarjeta</Label>
            <Input
              id="edit-card-name"
              maxLength={CARD_NAME_MAX_LENGTH}
              placeholder="Ej. Visa Oro BCP"
              aria-invalid={Boolean(editForm.formState.errors.name)}
              disabled={isSubmitting}
              {...editForm.register('name')}
            />
            {editForm.formState.errors.name && (
              <p className="text-xs text-destructive" role="alert">
                {editForm.formState.errors.name.message}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-card-issuer">Entidad emisora (opcional)</Label>
              <Input
                id="edit-card-issuer"
                maxLength={CARD_ISSUER_MAX_LENGTH}
                placeholder="Ej. BCP, BBVA, Interbank"
                aria-invalid={Boolean(editForm.formState.errors.issuer)}
                disabled={isSubmitting}
                {...editForm.register('issuer')}
              />
              {editForm.formState.errors.issuer && (
                <p className="text-xs text-destructive" role="alert">
                  {editForm.formState.errors.issuer.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-card-last-four">Últimos 4 dígitos (opcional)</Label>
              <Input
                id="edit-card-last-four"
                maxLength={4}
                inputMode="numeric"
                placeholder="Ej. 4242"
                aria-invalid={Boolean(editForm.formState.errors.lastFour)}
                disabled={isSubmitting}
                {...editForm.register('lastFour')}
              />
              {editForm.formState.errors.lastFour && (
                <p className="text-xs text-destructive" role="alert">
                  {editForm.formState.errors.lastFour.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-card-limit">Línea de crédito ({card.currency})</Label>
            <Input
              id="edit-card-limit"
              inputMode="decimal"
              placeholder="5000.00"
              aria-invalid={Boolean(editForm.formState.errors.creditLimit)}
              disabled={isSubmitting}
              {...editForm.register('creditLimit')}
            />
            {editForm.formState.errors.creditLimit && (
              <p className="text-xs text-destructive" role="alert">
                {editForm.formState.errors.creditLimit.message}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-card-close-day">Día de cierre (1–28)</Label>
              <Input
                id="edit-card-close-day"
                type="number"
                min={1}
                max={28}
                aria-invalid={Boolean(editForm.formState.errors.billingCloseDay)}
                disabled={isSubmitting}
                {...editForm.register('billingCloseDay')}
              />
              {editForm.formState.errors.billingCloseDay && (
                <p className="text-xs text-destructive" role="alert">
                  {editForm.formState.errors.billingCloseDay.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-card-due-day">Día límite de pago (1–28)</Label>
              <Input
                id="edit-card-due-day"
                type="number"
                min={1}
                max={28}
                aria-invalid={Boolean(editForm.formState.errors.paymentDueDay)}
                disabled={isSubmitting}
                {...editForm.register('paymentDueDay')}
              />
              {editForm.formState.errors.paymentDueDay && (
                <p className="text-xs text-destructive" role="alert">
                  {editForm.formState.errors.paymentDueDay.message}
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Guardando...' : 'Guardar cambios'}
            </Button>
          </DialogFooter>
        </form>
      ) : (
        <form
          onSubmit={createForm.handleSubmit(handleCreateSubmit)}
          className="space-y-4"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="create-card-name">Nombre de la tarjeta</Label>
            <Input
              id="create-card-name"
              maxLength={CARD_NAME_MAX_LENGTH}
              placeholder="Ej. Visa Oro BCP"
              aria-invalid={Boolean(createForm.formState.errors.name)}
              disabled={isSubmitting}
              {...createForm.register('name')}
            />
            {createForm.formState.errors.name && (
              <p className="text-xs text-destructive" role="alert">
                {createForm.formState.errors.name.message}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="create-card-currency">Moneda</Label>
              <select
                id="create-card-currency"
                className={SELECT_CLASS_NAME}
                aria-invalid={Boolean(createForm.formState.errors.currency)}
                disabled={isSubmitting}
                {...createForm.register('currency')}
              >
                {CARD_CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {CARD_CURRENCY_LABELS[code]}
                  </option>
                ))}
              </select>
              {createForm.formState.errors.currency && (
                <p className="text-xs text-destructive" role="alert">
                  {createForm.formState.errors.currency.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="create-card-limit">Línea de crédito</Label>
              <Input
                id="create-card-limit"
                inputMode="decimal"
                placeholder="5000.00"
                aria-invalid={Boolean(createForm.formState.errors.creditLimit)}
                disabled={isSubmitting}
                {...createForm.register('creditLimit')}
              />
              {createForm.formState.errors.creditLimit && (
                <p className="text-xs text-destructive" role="alert">
                  {createForm.formState.errors.creditLimit.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="create-card-issuer">Entidad emisora (opcional)</Label>
              <Input
                id="create-card-issuer"
                maxLength={CARD_ISSUER_MAX_LENGTH}
                placeholder="Ej. BCP"
                aria-invalid={Boolean(createForm.formState.errors.issuer)}
                disabled={isSubmitting}
                {...createForm.register('issuer')}
              />
              {createForm.formState.errors.issuer && (
                <p className="text-xs text-destructive" role="alert">
                  {createForm.formState.errors.issuer.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="create-card-last-four">Últimos 4 dígitos (opcional)</Label>
              <Input
                id="create-card-last-four"
                maxLength={4}
                inputMode="numeric"
                placeholder="4242"
                aria-invalid={Boolean(createForm.formState.errors.lastFour)}
                disabled={isSubmitting}
                {...createForm.register('lastFour')}
              />
              {createForm.formState.errors.lastFour && (
                <p className="text-xs text-destructive" role="alert">
                  {createForm.formState.errors.lastFour.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="create-card-close-day">Día de cierre (1–28)</Label>
              <Input
                id="create-card-close-day"
                type="number"
                min={1}
                max={28}
                aria-invalid={Boolean(createForm.formState.errors.billingCloseDay)}
                disabled={isSubmitting}
                {...createForm.register('billingCloseDay')}
              />
              {createForm.formState.errors.billingCloseDay && (
                <p className="text-xs text-destructive" role="alert">
                  {createForm.formState.errors.billingCloseDay.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="create-card-due-day">Día límite de pago (1–28)</Label>
              <Input
                id="create-card-due-day"
                type="number"
                min={1}
                max={28}
                aria-invalid={Boolean(createForm.formState.errors.paymentDueDay)}
                disabled={isSubmitting}
                {...createForm.register('paymentDueDay')}
              />
              {createForm.formState.errors.paymentDueDay && (
                <p className="text-xs text-destructive" role="alert">
                  {createForm.formState.errors.paymentDueDay.message}
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Creando...' : 'Crear tarjeta'}
            </Button>
          </DialogFooter>
        </form>
      )}
    </Dialog>
  );
}
