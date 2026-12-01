import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CardDetailPage from '../page';
import { cardsApi } from '@/lib/cards-api';
import { categoriesApi } from '@/lib/categories-api';
import { fundsApi } from '@/lib/funds-api';
import type {
  CardView,
  ListCardInstallmentsResponse,
  ListCardOperationsResponse,
} from '@/types/cards';

const mockUseParams = vi.fn();

vi.mock('next/navigation', () => ({
  useParams: () => mockUseParams(),
}));

vi.mock('@/lib/cards-api', () => ({
  cardsApi: {
    getById: vi.fn(),
    listOperations: vi.fn(),
    listInstallments: vi.fn(),
    update: vi.fn(),
    archive: vi.fn(),
  },
}));

vi.mock('@/lib/categories-api', () => ({
  categoriesApi: {
    list: vi.fn(),
  },
}));

vi.mock('@/lib/funds-api', () => ({
  fundsApi: {
    list: vi.fn(),
  },
}));

const mockedCardsApi = vi.mocked(cardsApi);
const mockedCategoriesApi = vi.mocked(categoriesApi);
const mockedFundsApi = vi.mocked(fundsApi);

const CARD_ID = '11111111-1111-4111-8111-111111111111';

const ACTIVE_CARD: CardView = {
  id: CARD_ID,
  name: 'Visa Oro',
  issuer: 'BCP',
  lastFour: '4242',
  currency: 'PEN',
  creditLimit: '5000.00',
  currentDebt: '300.00',
  availableCredit: '4700.00',
  billingCloseDay: 20,
  paymentDueDay: 5,
  isArchived: false,
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-04-15T18:00:00.000Z',
};

const OPS_RESPONSE: ListCardOperationsResponse = {
  items: [
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      creditCardId: CARD_ID,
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
  ],
  page: 1,
  limit: 20,
  total: 1,
  totalPages: 1,
};

const INST_RESPONSE: ListCardInstallmentsResponse = {
  items: [
    {
      id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      operationId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      creditCardId: CARD_ID,
      installmentNumber: 1,
      totalInstallments: 3,
      amount: '100.00',
      currency: 'PEN',
      billingStart: '2026-03-21',
      billingEnd: '2026-04-20',
      paymentDueDate: '2026-05-05',
      status: 'SCHEDULED',
      createdAt: '2026-04-15T18:00:00.000Z',
      updatedAt: '2026-04-15T18:00:00.000Z',
    },
  ],
  page: 1,
  limit: 20,
  total: 1,
  totalPages: 1,
};

describe('CardDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseParams.mockReturnValue({ id: CARD_ID });
    mockedCardsApi.listOperations.mockResolvedValue(OPS_RESPONSE);
    mockedCardsApi.listInstallments.mockResolvedValue(INST_RESPONSE);
    mockedCategoriesApi.list.mockResolvedValue({
      categories: [
        {
          id: '22222222-2222-4222-8222-222222222222',
          userId: null,
          name: 'Tecnología Antigua',
          kind: 'EXPENSE',
          color: null,
          icon: null,
          isSystem: false,
          isArchived: true,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    });
    mockedFundsApi.list.mockResolvedValue({
      funds: [],
      totalsByCurrency: [],
    });
  });

  it('renders card detail, billing cycle, operations and installments tabs using literal backend payloads', async () => {
    mockedCardsApi.getById.mockResolvedValueOnce({ card: ACTIVE_CARD });

    render(<CardDetailPage />);

    await waitFor(() => {
      expect(screen.getByText('Visa Oro')).toBeInTheDocument();
      expect(screen.getByText('Laptop accesorios')).toBeInTheDocument();
    });

    expect(mockedCategoriesApi.list).toHaveBeenCalledWith({ includeArchived: true });
    expect(mockedFundsApi.list).toHaveBeenCalledWith({ includeArchived: true });
    expect(screen.getByText(/Tecnología Antigua \(Archivada\)/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Cuotas \(1\)/i }));
    await waitFor(() => {
      expect(screen.getByText('Cuota 1 / 3')).toBeInTheDocument();
    });
  });

  it('allows viewing operations and installments on archived card while hiding mutating actions', async () => {
    mockedCardsApi.getById.mockResolvedValueOnce({
      card: { ...ACTIVE_CARD, isArchived: true, currentDebt: '0.00', availableCredit: '5000.00' },
    });

    render(<CardDetailPage />);

    await waitFor(() => {
      expect(screen.getByText('Archivada')).toBeInTheDocument();
      expect(screen.getByText('Laptop accesorios')).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Archivar' })).not.toBeInTheDocument();
  });
});
