import { ApiError, buildQueryString, fetchFromApi } from '@/lib/api-client';
import type {
  ArchiveRecurringRuleResponse,
  CreateRecurringRulePayload,
  CreateRecurringRuleResponse,
  GetRecurringRuleResponse,
  ListRecurringOccurrencesParams,
  ListRecurringOccurrencesResponse,
  ListRecurringRulesParams,
  ListRecurringRulesResponse,
  OccurrenceStatusResponse,
  PayRecurringOccurrencePayload,
  PayRecurringOccurrenceResponse,
  RecurringMutationOptions,
  UpdateRecurringRulePayload,
  UpdateRecurringRuleResponse,
} from '@/types/recurring';

const RECURRING_BASE_PATH = '/api/v1/recurring';

function resolveIdempotencyHeaders(
  options?: RecurringMutationOptions,
): Record<string, string> {
  const key = options?.idempotencyKey?.trim();
  if (!key || key.length < 1 || key.length > 128) {
    throw new ApiError(
      400,
      'BadRequest',
      'Se requiere un Idempotency-Key válido (entre 1 y 128 caracteres) para confirmar el pago.',
    );
  }
  return { 'Idempotency-Key': key };
}

export const recurringApi = {
  createRule(payload: CreateRecurringRulePayload): Promise<CreateRecurringRuleResponse> {
    return fetchFromApi<CreateRecurringRuleResponse>(`${RECURRING_BASE_PATH}/rules`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listRules(params?: ListRecurringRulesParams): Promise<ListRecurringRulesResponse> {
    const qs = buildQueryString({
      includeArchived: params?.includeArchived,
      isActive: params?.isActive,
      currency: params?.currency,
      kind: params?.kind,
      frequency: params?.frequency,
    });
    return fetchFromApi<ListRecurringRulesResponse>(`${RECURRING_BASE_PATH}/rules${qs}`);
  },

  getRuleById(id: string): Promise<GetRecurringRuleResponse> {
    return fetchFromApi<GetRecurringRuleResponse>(
      `${RECURRING_BASE_PATH}/rules/${encodeURIComponent(id)}`,
    );
  },

  updateRule(
    id: string,
    payload: UpdateRecurringRulePayload,
  ): Promise<UpdateRecurringRuleResponse> {
    return fetchFromApi<UpdateRecurringRuleResponse>(
      `${RECURRING_BASE_PATH}/rules/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
  },

  pauseRule(id: string): Promise<GetRecurringRuleResponse> {
    return fetchFromApi<GetRecurringRuleResponse>(
      `${RECURRING_BASE_PATH}/rules/${encodeURIComponent(id)}/pause`,
      { method: 'POST', body: JSON.stringify({}) },
    );
  },

  resumeRule(id: string): Promise<GetRecurringRuleResponse> {
    return fetchFromApi<GetRecurringRuleResponse>(
      `${RECURRING_BASE_PATH}/rules/${encodeURIComponent(id)}/resume`,
      { method: 'POST', body: JSON.stringify({}) },
    );
  },

  archiveRule(id: string): Promise<ArchiveRecurringRuleResponse> {
    return fetchFromApi<ArchiveRecurringRuleResponse>(
      `${RECURRING_BASE_PATH}/rules/${encodeURIComponent(id)}/archive`,
      { method: 'POST', body: JSON.stringify({}) },
    );
  },

  listOccurrences(
    params?: ListRecurringOccurrencesParams,
  ): Promise<ListRecurringOccurrencesResponse> {
    const qs = buildQueryString({
      fromDate: params?.fromDate,
      toDate: params?.toDate,
      status: params?.status,
      currency: params?.currency,
      kind: params?.kind,
      ruleId: params?.ruleId,
    });
    return fetchFromApi<ListRecurringOccurrencesResponse>(
      `${RECURRING_BASE_PATH}/occurrences${qs}`,
    );
  },

  payOccurrence(
    id: string,
    payload: PayRecurringOccurrencePayload,
    options?: RecurringMutationOptions,
  ): Promise<PayRecurringOccurrenceResponse> {
    const headers = resolveIdempotencyHeaders(options);
    return fetchFromApi<PayRecurringOccurrenceResponse>(
      `${RECURRING_BASE_PATH}/occurrences/${encodeURIComponent(id)}/pay`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      },
    );
  },

  skipOccurrence(id: string): Promise<OccurrenceStatusResponse> {
    return fetchFromApi<OccurrenceStatusResponse>(
      `${RECURRING_BASE_PATH}/occurrences/${encodeURIComponent(id)}/skip`,
      { method: 'POST', body: JSON.stringify({}) },
    );
  },

  unskipOccurrence(id: string): Promise<OccurrenceStatusResponse> {
    return fetchFromApi<OccurrenceStatusResponse>(
      `${RECURRING_BASE_PATH}/occurrences/${encodeURIComponent(id)}/unskip`,
      { method: 'POST', body: JSON.stringify({}) },
    );
  },
};
