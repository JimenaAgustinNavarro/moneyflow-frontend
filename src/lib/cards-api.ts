import { buildQueryString, fetchFromApi } from '@/lib/api-client';
import type {
  ArchiveCardResponse,
  CardMutationOptions,
  CreateCardPayload,
  CreateCardResponse,
  GetCardResponse,
  ListCardInstallmentsParams,
  ListCardInstallmentsResponse,
  ListCardOperationsParams,
  ListCardOperationsResponse,
  ListCardsParams,
  ListCardsResponse,
  RecordCardPaymentPayload,
  RecordCardPaymentResponse,
  RecordCardPurchasePayload,
  RecordCardPurchaseResponse,
  UpdateCardPayload,
  UpdateCardResponse,
} from '@/types/cards';

const CARDS_BASE_PATH = '/api/v1/cards';

function buildIdempotencyHeaders(options?: CardMutationOptions): Record<string, string> | undefined {
  const key = options?.idempotencyKey?.trim();
  if (!key) {
    return undefined;
  }
  return {
    'Idempotency-Key': key,
  };
}

export async function listCards(params?: ListCardsParams): Promise<ListCardsResponse> {
  const query = buildQueryString({
    includeArchived: params?.includeArchived,
    currency: params?.currency,
  });
  return fetchFromApi<ListCardsResponse>(`${CARDS_BASE_PATH}${query}`, {
    method: 'GET',
  });
}

export async function getCardById(id: string): Promise<GetCardResponse> {
  return fetchFromApi<GetCardResponse>(`${CARDS_BASE_PATH}/${encodeURIComponent(id)}`, {
    method: 'GET',
  });
}

export async function createCard(payload: CreateCardPayload): Promise<CreateCardResponse> {
  return fetchFromApi<CreateCardResponse>(CARDS_BASE_PATH, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateCard(
  id: string,
  payload: UpdateCardPayload,
): Promise<UpdateCardResponse> {
  return fetchFromApi<UpdateCardResponse>(`${CARDS_BASE_PATH}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function archiveCard(id: string): Promise<ArchiveCardResponse> {
  return fetchFromApi<ArchiveCardResponse>(
    `${CARDS_BASE_PATH}/${encodeURIComponent(id)}/archive`,
    {
      method: 'POST',
    },
  );
}

export async function recordCardPurchase(
  cardId: string,
  payload: RecordCardPurchasePayload,
  options?: CardMutationOptions,
): Promise<RecordCardPurchaseResponse> {
  return fetchFromApi<RecordCardPurchaseResponse>(
    `${CARDS_BASE_PATH}/${encodeURIComponent(cardId)}/purchases`,
    {
      method: 'POST',
      headers: buildIdempotencyHeaders(options),
      body: JSON.stringify(payload),
    },
  );
}

export async function recordCardPayment(
  cardId: string,
  payload: RecordCardPaymentPayload,
  options?: CardMutationOptions,
): Promise<RecordCardPaymentResponse> {
  return fetchFromApi<RecordCardPaymentResponse>(
    `${CARDS_BASE_PATH}/${encodeURIComponent(cardId)}/payments`,
    {
      method: 'POST',
      headers: buildIdempotencyHeaders(options),
      body: JSON.stringify(payload),
    },
  );
}

export async function listCardOperations(
  cardId: string,
  params?: ListCardOperationsParams,
): Promise<ListCardOperationsResponse> {
  const query = buildQueryString({
    kind: params?.kind,
    status: params?.status,
    fromDate: params?.fromDate,
    toDate: params?.toDate,
    page: params?.page,
    limit: params?.limit,
  });
  return fetchFromApi<ListCardOperationsResponse>(
    `${CARDS_BASE_PATH}/${encodeURIComponent(cardId)}/operations${query}`,
    {
      method: 'GET',
    },
  );
}

export async function listCardInstallments(
  cardId: string,
  params?: ListCardInstallmentsParams,
): Promise<ListCardInstallmentsResponse> {
  const query = buildQueryString({
    status: params?.status,
    fromDueDate: params?.fromDueDate,
    toDueDate: params?.toDueDate,
    page: params?.page,
    limit: params?.limit,
  });
  return fetchFromApi<ListCardInstallmentsResponse>(
    `${CARDS_BASE_PATH}/${encodeURIComponent(cardId)}/installments${query}`,
    {
      method: 'GET',
    },
  );
}

export const cardsApi = {
  list: listCards,
  getById: getCardById,
  create: createCard,
  update: updateCard,
  archive: archiveCard,
  recordPurchase: recordCardPurchase,
  recordPayment: recordCardPayment,
  listOperations: listCardOperations,
  listInstallments: listCardInstallments,
};
