import type { FundCurrencyCode } from '@/types/funds';

export type BudgetAlertStatus = 'OK' | 'WARNING' | 'EXCEEDED';

export interface BudgetView {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryColor: string | null;
  categoryIcon: string | null;
  categoryIsArchived: boolean;
  currency: FundCurrencyCode;
  yearMonth: string;
  amount: string;
  alertThresholdPercent: number;
  spentAmount: string;
  remainingAmount: string;
  exceededAmount: string;
  usagePercent: string;
  alertStatus: BudgetAlertStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetCurrencyTotalsView {
  currency: FundCurrencyCode;
  totalBudgeted: string;
  totalSpent: string;
  totalRemaining: string;
  totalExceeded: string;
  usagePercent: string;
  budgetCount: number;
  warningCount: number;
  exceededCount: number;
}

export interface ListBudgetsParams {
  yearMonth?: string;
  currency?: FundCurrencyCode;
}

export interface ListBudgetsResponse {
  yearMonth: string;
  budgets: BudgetView[];
  totalsByCurrency: BudgetCurrencyTotalsView[];
}

export interface CreateBudgetPayload {
  categoryId: string;
  currency: FundCurrencyCode;
  yearMonth: string;
  amount: string;
  alertThresholdPercent?: number;
}

export interface UpdateBudgetPayload {
  amount?: string;
  alertThresholdPercent?: number;
}

export interface BudgetMutationResponse {
  budget: BudgetView;
}

export interface CopyBudgetsFromPreviousPayload {
  targetYearMonth?: string;
}

export interface CopyBudgetsResponse {
  sourceYearMonth: string;
  targetYearMonth: string;
  createdCount: number;
  skippedExistingCount: number;
  skippedInactiveCategoryCount: number;
  createdBudgets: BudgetView[];
}

export interface DeleteBudgetResponse {
  deleted: true;
  id: string;
}
