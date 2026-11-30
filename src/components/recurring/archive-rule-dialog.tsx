'use client';

import * as React from 'react';
import { Archive, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { RecurringRuleView } from '@/types/recurring';

export interface ArchiveRuleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rule: RecurringRuleView | null;
  isSubmitting: boolean;
  onConfirm: () => void | Promise<void>;
}

export function ArchiveRuleDialog({
  open,
  onOpenChange,
  rule,
  isSubmitting,
  onConfirm,
}: ArchiveRuleDialogProps): React.JSX.Element {
  const titleId = React.useId();
  const descriptionId = React.useId();

  if (!rule) {
    return <></>;
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      titleId={titleId}
      descriptionId={descriptionId}
      closeDisabled={isSubmitting}
    >
      <DialogHeader>
        <DialogTitle id={titleId} className="flex items-center gap-2">
          <Archive className="h-5 w-5 text-destructive" aria-hidden="true" />
          <span>Archivar regla recurrente</span>
        </DialogTitle>
        <DialogDescription id={descriptionId}>
          ¿Deseas archivar <strong>{rule.name}</strong>? Se conservará el historial de pagos
          realizados, pero se eliminarán las ocurrencias pendientes futuras y no se generarán nuevas.
        </DialogDescription>
      </DialogHeader>

      <DialogFooter className="mt-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={isSubmitting}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          variant="destructive"
          onClick={onConfirm}
          disabled={isSubmitting}
          className="gap-2"
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          <span>{isSubmitting ? 'Archivando...' : 'Archivar regla'}</span>
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
