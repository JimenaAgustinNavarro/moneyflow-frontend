import { buildQueryString, fetchFromApi } from '@/lib/api-client';
import type {
  CreateGoalPayload,
  GoalResponse,
  ListGoalsParams,
  ListGoalsResponse,
  UpdateGoalPayload,
} from '@/types/goals';

const GOALS_BASE_PATH = '/api/v1/goals';

export const goalsApi = {
  list(params?: ListGoalsParams): Promise<ListGoalsResponse> {
    const qs = buildQueryString({
      status: params?.status,
      currency: params?.currency,
    });
    return fetchFromApi<ListGoalsResponse>(`${GOALS_BASE_PATH}${qs}`, {
      method: 'GET',
    });
  },

  getById(id: string): Promise<GoalResponse> {
    return fetchFromApi<GoalResponse>(`${GOALS_BASE_PATH}/${encodeURIComponent(id)}`, {
      method: 'GET',
    });
  },

  create(payload: CreateGoalPayload): Promise<GoalResponse> {
    return fetchFromApi<GoalResponse>(GOALS_BASE_PATH, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(id: string, payload: UpdateGoalPayload): Promise<GoalResponse> {
    return fetchFromApi<GoalResponse>(`${GOALS_BASE_PATH}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};
