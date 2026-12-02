import { buildQueryString, fetchFromApi } from '@/lib/api-client';
import type {
  BudgetMutationResponse,
  CopyBudgetsFromPreviousPayload,
  CopyBudgetsResponse,
  CreateBudgetPayload,
  DeleteBudgetResponse,
  ListBudgetsParams,
  ListBudgetsResponse,
  UpdateBudgetPayload,
} from '@/types/budgets';

const BUDGETS_BASE_PATH = '/api/v1/budgets';

export const budgetsApi = {
  list(params?: ListBudgetsParams): Promise<ListBudgetsResponse> {
    const qs = buildQueryString({
      yearMonth: params?.yearMonth,
      currency: params?.currency,
    });
    return fetchFromApi<ListBudgetsResponse>(`${BUDGETS_BASE_PATH}${qs}`);
  },

  create(payload: CreateBudgetPayload): Promise<BudgetMutationResponse> {
    return fetchFromApi<BudgetMutationResponse>(BUDGETS_BASE_PATH, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  copyFromPrevious(
    payload?: CopyBudgetsFromPreviousPayload,
  ): Promise<CopyBudgetsResponse> {
    return fetchFromApi<CopyBudgetsResponse>(`${BUDGETS_BASE_PATH}/copy-from-previous`, {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    });
  },

  update(id: string, payload: UpdateBudgetPayload): Promise<BudgetMutationResponse> {
    return fetchFromApi<BudgetMutationResponse>(`${BUDGETS_BASE_PATH}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  delete(id: string): Promise<DeleteBudgetResponse> {
    return fetchFromApi<DeleteBudgetResponse>(`${BUDGETS_BASE_PATH}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
