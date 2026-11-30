import type { CategoryKind } from '@/types/categories';
import type { FundCurrencyCode } from '@/types/funds';
import type { TransactionDetailView } from '@/types/ledger';

export type RecurringFrequencyValue = 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY' | 'YEARLY';

export type RecurringOccurrenceStatusValue = 'PENDING' | 'PAID' | 'SKIPPED';

export type RecurringVisualStatus = 'OVERDUE' | 'PENDING' | 'PAID' | 'SKIPPED';

export interface RecurringRuleView {
  id: string;
  name: string;
  kind: CategoryKind;
  amount: string;
  currency: FundCurrencyCode;
  frequency: RecurringFrequencyValue;
  startDate: string;
  endDate: string | null;
  anchorDay: number;
  categoryId: string;
  defaultFundId: string | null;
  notes: string | null;
  isActive: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RecurringOccurrenceView {
  id: string;
  ruleId: string;
  ruleName: string;
  kind: CategoryKind;
  currency: FundCurrencyCode;
  frequency: RecurringFrequencyValue;
  categoryId: string;
  defaultFundId: string | null;
  ruleIsActive: boolean;
  ruleIsArchived: boolean;
  scheduledDate: string;
  expectedAmount: string;
  status: RecurringOccurrenceStatusValue;
  isOverdue: boolean;
  paidTransactionId: string | null;
  paidAmount: string | null;
  paidAt: string | null;
  skippedAt: string | null;
  lastVoidedTransactionId: string | null;
  lastVoidedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RecurringCurrencyTotalsView {
  currency: FundCurrencyCode;
  pendingIncome: string;
  pendingExpense: string;
  paidIncome: string;
  paidExpense: string;
  pendingCount: number;
  overdueCount: number;
}

export interface CreateRecurringRulePayload {
  name: string;
  kind: CategoryKind;
  amount: string;
  currency: FundCurrencyCode;
  frequency: RecurringFrequencyValue;
  startDate: string;
  endDate?: string;
  categoryId: string;
  defaultFundId?: string;
  notes?: string;
}

export interface UpdateRecurringRulePayload {
  name?: string;
  amount?: string;
  frequency?: RecurringFrequencyValue;
  startDate?: string;
  endDate?: string | null;
  categoryId?: string;
  defaultFundId?: string | null;
  notes?: string | null;
}

export interface PayRecurringOccurrencePayload {
  fundId: string;
  amount?: string;
  occurredOn?: string;
  description?: string;
  notes?: string | null;
}

export interface ListRecurringRulesParams {
  includeArchived?: boolean;
  isActive?: boolean;
  kind?: CategoryKind;
  currency?: FundCurrencyCode;
  frequency?: RecurringFrequencyValue;
}

export interface ListRecurringOccurrencesParams {
  fromDate?: string;
  toDate?: string;
  status?: RecurringOccurrenceStatusValue;
  currency?: FundCurrencyCode;
  kind?: CategoryKind;
  ruleId?: string;
}

export interface RecurringMutationOptions {
  idempotencyKey?: string;
}

export interface CreateRecurringRuleResponse {
  rule: RecurringRuleView;
  materializedCount: number;
}

export interface ListRecurringRulesResponse {
  rules: RecurringRuleView[];
}

export interface GetRecurringRuleResponse {
  rule: RecurringRuleView;
}

export interface UpdateRecurringRuleResponse {
  rule: RecurringRuleView;
}

export interface ArchiveRecurringRuleResponse {
  rule: RecurringRuleView;
  deletedPendingCount: number;
}

export interface ListRecurringOccurrencesResponse {
  horizonStart: string;
  horizonEnd: string;
  occurrences: RecurringOccurrenceView[];
  totalsByCurrency: RecurringCurrencyTotalsView[];
}

export interface PayRecurringOccurrenceResponse {
  occurrence: RecurringOccurrenceView;
  transaction: TransactionDetailView;
  fundBalanceAfter: string;
}

export interface OccurrenceStatusResponse {
  occurrence: RecurringOccurrenceView;
}
