'use client';

import * as React from 'react';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import {
  CARD_INSTALLMENT_STATUS_LABELS,
  CARD_OPERATION_KIND_LABELS,
  CARD_OPERATION_STATUS_LABELS,
} from '@/lib/cards-schemas';
import type {
  CardInstallmentStatusValue,
  CardOperationKindValue,
  CardOperationStatusValue,
} from '@/types/cards';

const OPERATION_KIND_VARIANT: Record<
  CardOperationKindValue,
  NonNullable<BadgeProps['variant']>
> = {
  PURCHASE: 'destructive',
  PAYMENT: 'income',
};

const OPERATION_STATUS_VARIANT: Record<
  CardOperationStatusValue,
  NonNullable<BadgeProps['variant']>
> = {
  POSTED: 'outline',
  VOIDED: 'secondary',
};

const INSTALLMENT_STATUS_VARIANT: Record<
  CardInstallmentStatusValue,
  NonNullable<BadgeProps['variant']>
> = {
  SCHEDULED: 'outline',
  VOIDED: 'secondary',
};

export function CardStatusBadge({
  isArchived,
  className,
}: {
  isArchived: boolean;
  className?: string;
}): React.JSX.Element {
  return (
    <Badge variant={isArchived ? 'secondary' : 'outline'} className={className}>
      {isArchived ? 'Archivada' : 'Activa'}
    </Badge>
  );
}

export function CardOperationKindBadge({
  kind,
  className,
}: {
  kind: CardOperationKindValue;
  className?: string;
}): React.JSX.Element {
  return (
    <Badge variant={OPERATION_KIND_VARIANT[kind]} className={className}>
      {CARD_OPERATION_KIND_LABELS[kind]}
    </Badge>
  );
}

export function CardOperationStatusBadge({
  status,
  className,
}: {
  status: CardOperationStatusValue;
  className?: string;
}): React.JSX.Element {
  return (
    <Badge variant={OPERATION_STATUS_VARIANT[status]} className={className}>
      {CARD_OPERATION_STATUS_LABELS[status]}
    </Badge>
  );
}

export function CardInstallmentStatusBadge({
  status,
  className,
}: {
  status: CardInstallmentStatusValue;
  className?: string;
}): React.JSX.Element {
  return (
    <Badge variant={INSTALLMENT_STATUS_VARIANT[status]} className={className}>
      {CARD_INSTALLMENT_STATUS_LABELS[status]}
    </Badge>
  );
}
