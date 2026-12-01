import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cardsApi } from '../cards-api';
import { fetchFromApi } from '../api-client';
import type {
  ArchiveCardResponse,
  CreateCardResponse,
  GetCardResponse,
  ListCardInstallmentsResponse,
  ListCardOperationsResponse,
  ListCardsResponse,
  RecordCardPaymentResponse,
  RecordCardPurchaseResponse,
  UpdateCardResponse,
} from '@/types/cards';

vi.mock('../api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api-client')>();
  return {
    ...actual,
    fetchFromApi: vi.fn(),
  };
});

const mockedFetchFromApi = vi.mocked(fetchFromApi);

const SAMPLE_CARD = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Visa Oro',
  issuer: 'BCP',
  lastFour: '4242',
  currency: 'PEN' as const,
  creditLimit: '5000.00',
  currentDebt: '0.00',
  availableCredit: '5000.00',
  billingCloseDay: 20,
  paymentDueDay: 5,
  isArchived: false,
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-01T10:00:00.000Z',
};

describe('cards-api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls GET /api/v1/cards with includeArchived and currency query params', async () => {
    const response: ListCardsResponse = {
      cards: [SAMPLE_CARD],
      totalsByCurrency: [
        {
          currency: 'PEN',
          totalCreditLimit: '5000.00',
          totalCurrentDebt: '0.00',
          totalAvailableCredit: '5000.00',
          cardCount: 1,
        },
      ],
    };
    mockedFetchFromApi.mockResolvedValueOnce(response);

    const res = await cardsApi.list({ includeArchived: true, currency: 'PEN' });

    expect(res).toEqual(response);
    expect(mockedFetchFromApi).toHaveBeenCalledWith(
      '/api/v1/cards?includeArchived=true&currency=PEN',
      { method: 'GET' },
    );
  });

  it('calls getById, create, update and archive endpoints accurately', async () => {
    const getRes: GetCardResponse = { card: SAMPLE_CARD };
    const createRes: CreateCardResponse = { card: SAMPLE_CARD };
    const updateRes: UpdateCardResponse = { card: { ...SAMPLE_CARD, name: 'Visa Platinum' } };
    const archiveRes: ArchiveCardResponse = { card: { ...SAMPLE_CARD, isArchived: true } };

    mockedFetchFromApi
      .mockResolvedValueOnce(getRes)
      .mockResolvedValueOnce(createRes)
      .mockResolvedValueOnce(updateRes)
      .mockResolvedValueOnce(archiveRes);

    await cardsApi.getById(SAMPLE_CARD.id);
    await cardsApi.create({
      name: 'Visa Oro',
      currency: 'PEN',
      creditLimit: '5000.00',
      billingCloseDay: 20,
      paymentDueDay: 5,
    });
    await cardsApi.update(SAMPLE_CARD.id, { name: 'Visa Platinum' });
    await cardsApi.archive(SAMPLE_CARD.id);

    expect(mockedFetchFromApi).toHaveBeenNthCalledWith(
      1,
      `/api/v1/cards/${SAMPLE_CARD.id}`,
      { method: 'GET' },
    );
    expect(mockedFetchFromApi).toHaveBeenNthCalledWith(2, '/api/v1/cards', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Visa Oro',
        currency: 'PEN',
        creditLimit: '5000.00',
        billingCloseDay: 20,
        paymentDueDay: 5,
      }),
    });
    expect(mockedFetchFromApi).toHaveBeenNthCalledWith(
      3,
      `/api/v1/cards/${SAMPLE_CARD.id}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ name: 'Visa Platinum' }),
      },
    );
    expect(mockedFetchFromApi).toHaveBeenNthCalledWith(
      4,
      `/api/v1/cards/${SAMPLE_CARD.id}/archive`,
      { method: 'POST' },
    );
  });

  it('sends Idempotency-Key header on POST /api/v1/cards/:id/purchases', async () => {
    const purchaseResponse: RecordCardPurchaseResponse = {
      operation: {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        creditCardId: SAMPLE_CARD.id,
        transactionId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        kind: 'PURCHASE',
        status: 'POSTED',
        amount: '300.00',
        currency: 'PEN',
        occurredOn: '2026-04-15',
        description: 'Laptop accesorios',
        notes: null,
        categoryId: '22222222-2222-4222-8222-222222222222',
        fundId: null,
        installmentsCount: 3,
        createdAt: '2026-04-15T18:00:00.000Z',
        updatedAt: '2026-04-15T18:00:00.000Z',
      },
      installments: [],
      transaction: {
        id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        type: 'EXPENSE',
        status: 'POSTED',
        amount: '300.00',
        currency: 'PEN',
        occurredOn: '2026-04-15',
        recordedAt: '2026-04-15T18:00:00.000Z',
        description: 'Laptop accesorios',
        notes: null,
        categoryId: '22222222-2222-4222-8222-222222222222',
        relatedTransactionId: null,
        idempotencyKey: 'purchase-001',
        createdAt: '2026-04-15T18:00:00.000Z',
        updatedAt: '2026-04-15T18:00:00.000Z',
        entries: [],
        splits: [],
      },
      card: {
        ...SAMPLE_CARD,
        currentDebt: '300.00',
        availableCredit: '4700.00',
      },
    };
    mockedFetchFromApi.mockResolvedValueOnce(purchaseResponse);

    await cardsApi.recordPurchase(
      SAMPLE_CARD.id,
      {
        amount: '300.00',
        categoryId: '22222222-2222-4222-8222-222222222222',
        description: 'Laptop accesorios',
        installments: 3,
        occurredOn: '2026-04-15',
      },
      { idempotencyKey: 'purchase-001' },
    );

    expect(mockedFetchFromApi).toHaveBeenCalledWith(
      `/api/v1/cards/${SAMPLE_CARD.id}/purchases`,
      {
        method: 'POST',
        headers: { 'Idempotency-Key': 'purchase-001' },
        body: JSON.stringify({
          amount: '300.00',
          categoryId: '22222222-2222-4222-8222-222222222222',
          description: 'Laptop accesorios',
          installments: 3,
          occurredOn: '2026-04-15',
        }),
      },
    );
  });

  it('calls GET /api/v1/cards/:id/operations and /installments with filters and pagination', async () => {
    const opsRes: ListCardOperationsResponse = {
      items: [],
      page: 2,
      limit: 20,
      total: 0,
      totalPages: 0,
    };
    const instRes: ListCardInstallmentsResponse = {
      items: [],
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    };

    mockedFetchFromApi.mockResolvedValueOnce(opsRes).mockResolvedValueOnce(instRes);

    await cardsApi.listOperations(SAMPLE_CARD.id, {
      kind: 'PURCHASE',
      status: 'POSTED',
      page: 2,
      limit: 20,
    });
    await cardsApi.listInstallments(SAMPLE_CARD.id, {
      status: 'SCHEDULED',
      fromDueDate: '2026-05-01',
      toDueDate: '2026-05-31',
      page: 1,
      limit: 20,
    });

    expect(mockedFetchFromApi).toHaveBeenNthCalledWith(
      1,
      `/api/v1/cards/${SAMPLE_CARD.id}/operations?kind=PURCHASE&status=POSTED&page=2&limit=20`,
      { method: 'GET' },
    );
    expect(mockedFetchFromApi).toHaveBeenNthCalledWith(
      2,
      `/api/v1/cards/${SAMPLE_CARD.id}/installments?status=SCHEDULED&fromDueDate=2026-05-01&toDueDate=2026-05-31&page=1&limit=20`,
      { method: 'GET' },
    );
  });

  it('sends Idempotency-Key header on POST /api/v1/cards/:id/payments with literal CARD_PAYMENT response', async () => {
    const paymentResponse: RecordCardPaymentResponse = {
      operation: {
        id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        creditCardId: SAMPLE_CARD.id,
        transactionId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        kind: 'PAYMENT',
        status: 'POSTED',
        amount: '200.00',
        currency: 'PEN',
        occurredOn: '2026-04-20',
        description: 'Pago Visa Oro',
        notes: null,
        categoryId: null,
        fundId: '33333333-3333-4333-8333-333333333333',
        installmentsCount: null,
        createdAt: '2026-04-20T18:00:00.000Z',
        updatedAt: '2026-04-20T18:00:00.000Z',
      },
      transaction: {
        id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        type: 'CARD_PAYMENT',
        status: 'POSTED',
        amount: '200.00',
        currency: 'PEN',
        occurredOn: '2026-04-20',
        recordedAt: '2026-04-20T18:00:00.000Z',
        description: 'Pago Visa Oro',
        notes: null,
        categoryId: null,
        relatedTransactionId: null,
        idempotencyKey: 'payment-001',
        createdAt: '2026-04-20T18:00:00.000Z',
        updatedAt: '2026-04-20T18:00:00.000Z',
        entries: [
          {
            id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
            fundId: '33333333-3333-4333-8333-333333333333',
            signedAmount: '-200.00',
            currency: 'PEN',
            occurredOn: '2026-04-20',
            createdAt: '2026-04-20T18:00:00.000Z',
          },
        ],
        splits: [],
      },
      card: {
        ...SAMPLE_CARD,
        currentDebt: '100.00',
        availableCredit: '4900.00',
      },
      fundBalanceAfter: '800.00',
    };

    mockedFetchFromApi.mockResolvedValueOnce(paymentResponse);

    const res = await cardsApi.recordPayment(
      SAMPLE_CARD.id,
      {
        fundId: '33333333-3333-4333-8333-333333333333',
        amount: '200.00',
        occurredOn: '2026-04-20',
        description: 'Pago Visa Oro',
      },
      { idempotencyKey: 'payment-001' },
    );

    expect(res.transaction.type).toBe('CARD_PAYMENT');
    expect(mockedFetchFromApi).toHaveBeenCalledWith(
      `/api/v1/cards/${SAMPLE_CARD.id}/payments`,
      {
        method: 'POST',
        headers: { 'Idempotency-Key': 'payment-001' },
        body: JSON.stringify({
          fundId: '33333333-3333-4333-8333-333333333333',
          amount: '200.00',
          occurredOn: '2026-04-20',
          description: 'Pago Visa Oro',
        }),
      },
    );
  });
});
