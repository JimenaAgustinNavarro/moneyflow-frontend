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
import { budgetsApi } from '@/lib/budgets-api';
import { formatMonthLabelEs } from '@/lib/dashboard-utils';
import { formatCurrency } from '@/lib/money';
import type { BudgetView } from '@/types/budgets';

export interface DeleteBudgetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  budget: BudgetView | null;
  onSuccess: (deletedId: string) => void | Promise<void>;
}

export function DeleteBudgetDialog({
  open,
  onOpenChange,
  budget,
  onSuccess,
}: DeleteBudgetDialogProps): React.JSX.Element {
  const titleId = React.useId();
  const descriptionId = React.useId();

  const [isDeleting, setIsDeleting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setIsDeleting(false);
      setErrorMessage(null);
    }
  }, [open, budget?.id]);

  const handleConfirmDelete = async (): Promise<void> => {
    if (!budget || isDeleting) {
      return;
    }

    setIsDeleting(true);
    setErrorMessage(null);
    try {
      const response = await budgetsApi.delete(budget.id);
      onOpenChange(false);
      await onSuccess(response.id);
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'No se pudo eliminar el presupuesto.', {
          domain: 'budgets',
        }),
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      titleId={titleId}
      descriptionId={descriptionId}
      closeDisabled={isDeleting}
    >
      <DialogHeader>
        <DialogTitle id={titleId}>Eliminar presupuesto</DialogTitle>
        <DialogDescription id={descriptionId}>
          Esta acción eliminará permanentemente el presupuesto mensual. Tus movimientos registrados
          no se verán afectados.
        </DialogDescription>
      </DialogHeader>

      {budget ? (
        <div className="mt-4 rounded-lg border border-border bg-secondary/30 p-3 text-sm">
          <p className="font-semibold text-foreground">{budget.categoryName}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {formatMonthLabelEs(budget.yearMonth)} · Límite{' '}
            {formatCurrency(budget.amount, budget.currency)}
          </p>
        </div>
      ) : null}

      {errorMessage ? (
        <Alert variant="destructive" className="mt-4">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      <DialogFooter className="mt-6">
        <Button
          type="button"
          variant="outline"
          disabled={isDeleting}
          onClick={() => onOpenChange(false)}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          variant="destructive"
          disabled={isDeleting || !budget}
          onClick={() => void handleConfirmDelete()}
        >
          {isDeleting ? 'Eliminando...' : 'Eliminar presupuesto'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
