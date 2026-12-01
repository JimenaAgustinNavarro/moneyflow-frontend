'use client';

import * as React from 'react';
import { AlertCircle, AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { getApiErrorMessage } from '@/lib/api-error-messages';
import { cardsApi } from '@/lib/cards-api';
import { formatCurrency, isZeroMoney } from '@/lib/money';
import type { CardView } from '@/types/cards';

export interface ArchiveCardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card: CardView | null;
  onSuccess: (archivedCard: CardView) => void | Promise<void>;
}

export function ArchiveCardDialog({
  open,
  onOpenChange,
  card,
  onSuccess,
}: ArchiveCardDialogProps): React.JSX.Element {
  const titleId = React.useId();
  const descriptionId = React.useId();

  const [isArchiving, setIsArchiving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setErrorMessage(null);
      setIsArchiving(false);
    }
  }, [open, card?.id]);

  const hasOutstandingDebt = card ? !isZeroMoney(card.currentDebt) : false;

  const handleConfirmArchive = async (): Promise<void> => {
    if (!card || hasOutstandingDebt) {
      return;
    }

    setIsArchiving(true);
    setErrorMessage(null);
    try {
      const response = await cardsApi.archive(card.id);
      onOpenChange(false);
      await onSuccess(response.card);
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'No se pudo archivar la tarjeta.', { domain: 'cards' }),
      );
    } finally {
      setIsArchiving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      titleId={titleId}
      descriptionId={descriptionId}
      closeDisabled={isArchiving}
    >
      <DialogHeader>
        <DialogTitle id={titleId}>Archivar tarjeta</DialogTitle>
        <DialogDescription id={descriptionId}>
          Esta acción realiza un archivado lógico. El historial de operaciones y cuotas seguirá
          disponible para consulta.
        </DialogDescription>
      </DialogHeader>

      {card && (
        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-secondary/30 p-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-foreground">{card.name}</span>
              <span className="font-semibold tabular-nums text-foreground">
                Deuda: {formatCurrency(card.currentDebt, card.currency)}
              </span>
            </div>
          </div>

          {hasOutstandingDebt && (
            <Alert variant="warning">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Deuda pendiente</AlertTitle>
              <AlertDescription>
                La deuda actual debe quedar en 0.00 antes de poder archivar esta tarjeta de crédito.
              </AlertDescription>
            </Alert>
          )}

          {errorMessage && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          )}
        </div>
      )}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={isArchiving}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          variant="destructive"
          onClick={() => void handleConfirmArchive()}
          disabled={isArchiving || !card || hasOutstandingDebt}
        >
          {isArchiving ? 'Archivando...' : 'Confirmar archivado'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
