import type { FundCurrencyCode, FundTypeValue } from '@/types/funds';

export type GoalStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';

export interface GoalView {
  id: string;
  fundId: string;
  fundName: string;
  fundType: FundTypeValue;
  fundColor: string | null;
  fundIcon: string | null;
  fundIsArchived: boolean;
  currency: FundCurrencyCode;
  name: string;
  targetAmount: string;
  currentAmount: string;
  remainingAmount: string;
  exceededAmount: string;
  progressPercent: string;
  targetDate: string | null;
  monthlySuggestedAmount: string | null;
  isOverdue: boolean;
  notes: string | null;
  status: GoalStatus;
  completedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GoalCurrencyTotalsView {
  currency: FundCurrencyCode;
  totalTarget: string;
  totalCurrent: string;
  totalRemaining: string;
  totalExceeded: string;
  progressPercent: string;
  goalCount: number;
  activeCount: number;
  completedCount: number;
  archivedCount: number;
}

export interface ListGoalsParams {
  status?: GoalStatus;
  currency?: FundCurrencyCode;
}

export interface ListGoalsResponse {
  goals: GoalView[];
  totalsByCurrency: GoalCurrencyTotalsView[];
}

export interface GoalResponse {
  goal: GoalView;
}

export interface CreateGoalPayload {
  fundId: string;
  name: string;
  targetAmount: string;
  targetDate?: string | null;
  notes?: string | null;
}

export interface UpdateGoalPayload {
  name?: string;
  targetAmount?: string;
  targetDate?: string | null;
  notes?: string | null;
  status?: GoalStatus;
}
