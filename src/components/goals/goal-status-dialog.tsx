'use client';

import * as React from 'react';
import { AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { getApiErrorMessage } from '@/lib/api-error-messages';
import { goalsApi } from '@/lib/goals-api';
import { formatCurrency } from '@/lib/money';
import type { GoalStatus, GoalView } from '@/types/goals';

export interface GoalStatusTransitionRequest {
  goal: GoalView;
  targetStatus: GoalStatus;
}

export interface GoalStatusDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request: GoalStatusTransitionRequest | null;
  onSuccess: (updatedGoal: GoalView) => void | Promise<void>;
}

const TRANSITION_COPY: Record<
  GoalStatus,
  {
    title: string;
    description: string;
    confirmLabel: string;
    submittingLabel: string;
  }
> = {
  COMPLETED: {
    title: 'Marcar meta como completada',
    description:
      'La meta pasará a estado Completada y dejará de ocupar el límite de una meta activa en este fondo.',
    confirmLabel: 'Confirmar completada',
    submittingLabel: 'Completando...',
  },
  ARCHIVED: {
    title: 'Archivar meta de ahorro',
    description:
      'La meta pasará a estado Archivada conservando su historial. No se realiza ningún borrado físico.',
    confirmLabel: 'Confirmar archivo',
    submittingLabel: 'Archivando...',
  },
  ACTIVE: {
    title: 'Reactivar meta de ahorro',
    description:
      'La meta volverá a estado Activa si el fondo vinculado está activo y no tiene otra meta activa.',
    confirmLabel: 'Confirmar reactivación',
    submittingLabel: 'Reactivando...',
  },
};

export function GoalStatusDialog({
  open,
  onOpenChange,
  request,
  onSuccess,
}: GoalStatusDialogProps): React.JSX.Element {
  const titleId = React.useId();
  const descriptionId = React.useId();

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setIsSubmitting(false);
      setErrorMessage(null);
    }
  }, [open, request?.goal.id, request?.targetStatus]);

  const copy = request ? TRANSITION_COPY[request.targetStatus] : TRANSITION_COPY.ARCHIVED;

  const handleConfirm = async (): Promise<void> => {
    if (!request || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const response = await goalsApi.update(request.goal.id, {
        status: request.targetStatus,
      });
      onOpenChange(false);
      await onSuccess(response.goal);
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'No se pudo actualizar el estado de la meta.', {
          domain: 'goals',
        }),
      );
    } finally {
      setIsSubmitting(false);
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
        <DialogTitle id={titleId}>{copy.title}</DialogTitle>
        <DialogDescription id={descriptionId}>{copy.description}</DialogDescription>
      </DialogHeader>

      {request ? (
        <div className="mt-4 space-y-3">
          {errorMessage ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          <div className="rounded-lg border border-border bg-secondary/40 p-3 text-sm">
            <p className="font-medium text-foreground">{request.goal.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Fondo: {request.goal.fundName} ({request.goal.currency}) ·{' '}
              <span className="tabular-nums">
                {formatCurrency(request.goal.currentAmount, request.goal.currency)} /{' '}
                {formatCurrency(request.goal.targetAmount, request.goal.currency)}
              </span>{' '}
              ({request.goal.progressPercent}%)
            </p>
          </div>
        </div>
      ) : null}

      <DialogFooter className="mt-6">
        <Button
          type="button"
          variant="outline"
          disabled={isSubmitting}
          onClick={() => onOpenChange(false)}
        >
          Cancelar
        </Button>
        <Button type="button" disabled={isSubmitting || !request} onClick={() => void handleConfirm()}>
          {isSubmitting ? copy.submittingLabel : copy.confirmLabel}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
