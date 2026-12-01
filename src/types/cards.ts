import type { FundCurrencyCode } from '@/types/funds';
import type { TransactionDetailView } from '@/types/ledger';

export type CardOperationKindValue = 'PURCHASE' | 'PAYMENT';
export type CardOperationStatusValue = 'POSTED' | 'VOIDED';
export type CardInstallmentStatusValue = 'SCHEDULED' | 'VOIDED';

export interface CardView {
  id: string;
  name: string;
  issuer: string | null;
  lastFour: string | null;
  currency: FundCurrencyCode;
  creditLimit: string;
  currentDebt: string;
  availableCredit: string;
  billingCloseDay: number;
  paymentDueDay: number;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CardCyclePeriodView {
  billingStart: string;
  billingEnd: string;
  paymentDueDate: string;
}

export interface CardCycleSummaryView {
  referenceDateLima: string;
  currentCycle: CardCyclePeriodView;
  nextCycle: CardCyclePeriodView;
  nextPaymentDueDate: string;
}

export interface CardCurrencyTotalsView {
  currency: FundCurrencyCode;
  totalCreditLimit: string;
  totalCurrentDebt: string;
  totalAvailableCredit: string;
  cardCount: number;
}

export interface CreateCardPayload {
  name: string;
  currency: FundCurrencyCode;
  creditLimit: string;
  billingCloseDay: number;
  paymentDueDay: number;
  issuer?: string | null;
  lastFour?: string | null;
}

export interface ListCardsParams {
  includeArchived?: boolean;
  currency?: FundCurrencyCode;
}

export interface UpdateCardPayload {
  name?: string;
  creditLimit?: string;
  billingCloseDay?: number;
  paymentDueDay?: number;
  issuer?: string | null;
  lastFour?: string | null;
}

export interface CreateCardResponse {
  card: CardView;
}

export interface ListCardsResponse {
  cards: CardView[];
  totalsByCurrency: CardCurrencyTotalsView[];
}

export interface GetCardResponse {
  card: CardView;
}

export interface UpdateCardResponse {
  card: CardView;
}

export interface ArchiveCardResponse {
  card: CardView;
}

export interface RecordCardPurchasePayload {
  amount: string;
  categoryId: string;
  description: string;
  installments?: number;
  occurredOn?: string;
  notes?: string | null;
}

export interface RecordCardPaymentPayload {
  fundId: string;
  amount: string;
  occurredOn?: string;
  description?: string;
  notes?: string | null;
}

export interface CardMutationOptions {
  idempotencyKey?: string;
}

export interface ListCardOperationsParams {
  kind?: CardOperationKindValue;
  status?: CardOperationStatusValue;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}

export interface ListCardInstallmentsParams {
  status?: CardInstallmentStatusValue;
  fromDueDate?: string;
  toDueDate?: string;
  page?: number;
  limit?: number;
}

export interface CardOperationView {
  id: string;
  creditCardId: string;
  transactionId: string;
  kind: CardOperationKindValue;
  status: CardOperationStatusValue;
  amount: string;
  currency: FundCurrencyCode;
  occurredOn: string;
  description: string;
  notes: string | null;
  categoryId: string | null;
  fundId: string | null;
  installmentsCount: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface CardInstallmentView {
  id: string;
  operationId: string;
  creditCardId: string;
  installmentNumber: number;
  totalInstallments: number;
  amount: string;
  currency: FundCurrencyCode;
  billingStart: string;
  billingEnd: string;
  paymentDueDate: string;
  status: CardInstallmentStatusValue;
  createdAt: string;
  updatedAt: string;
}

export interface RecordCardPurchaseResponse {
  operation: CardOperationView;
  installments: CardInstallmentView[];
  transaction: TransactionDetailView;
  card: CardView;
}

export interface RecordCardPaymentResponse {
  operation: CardOperationView;
  transaction: TransactionDetailView;
  card: CardView;
  fundBalanceAfter: string;
}

export interface ListCardOperationsResponse {
  items: CardOperationView[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListCardInstallmentsResponse {
  items: CardInstallmentView[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
