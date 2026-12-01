import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import CardsPage from '../page';
import { cardsApi } from '@/lib/cards-api';
import type { CardView, ListCardsResponse } from '@/types/cards';

vi.mock('@/lib/cards-api', () => ({
  cardsApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    archive: vi.fn(),
  },
}));

const mockedCardsApi = vi.mocked(cardsApi);

const ACTIVE_PEN_CARD: CardView = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Visa Oro BCP',
  issuer: 'BCP',
  lastFour: '4242',
  currency: 'PEN',
  creditLimit: '5000.00',
  currentDebt: '1250.50',
  availableCredit: '3749.50',
  billingCloseDay: 20,
  paymentDueDay: 5,
  isArchived: false,
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-04-15T18:00:00.000Z',
};

const ZERO_DEBT_USD_CARD: CardView = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Mastercard Black',
  issuer: 'BBVA',
  lastFour: '8888',
  currency: 'USD',
  creditLimit: '2000.00',
  currentDebt: '0.00',
  availableCredit: '2000.00',
  billingCloseDay: 15,
  paymentDueDay: 2,
  isArchived: false,
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-04-15T18:00:00.000Z',
};

const ARCHIVED_PEN_CARD: CardView = {
  id: '33333333-3333-4333-8333-333333333333',
  name: 'Visa Antigua',
  issuer: null,
  lastFour: null,
  currency: 'PEN',
  creditLimit: '1000.00',
  currentDebt: '0.00',
  availableCredit: '1000.00',
  billingCloseDay: 10,
  paymentDueDay: 25,
  isArchived: true,
  createdAt: '2025-01-01T10:00:00.000Z',
  updatedAt: '2026-01-01T10:00:00.000Z',
};

describe('CardsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders PEN and USD totals separately from totalsByCurrency excluding archived cards', async () => {
    const response: ListCardsResponse = {
      cards: [ACTIVE_PEN_CARD, ZERO_DEBT_USD_CARD],
      totalsByCurrency: [
        {
          currency: 'USD',
          totalCreditLimit: '2000.00',
          totalCurrentDebt: '0.00',
          totalAvailableCredit: '2000.00',
          cardCount: 1,
        },
        {
          currency: 'PEN',
          totalCreditLimit: '5000.00',
          totalCurrentDebt: '1250.50',
          totalAvailableCredit: '3749.50',
          cardCount: 1,
        },
      ],
    };
    mockedCardsApi.list.mockResolvedValueOnce(response);

    render(<CardsPage />);

    await waitFor(() => {
      expect(screen.getByText('Visa Oro BCP')).toBeInTheDocument();
    });

    const totalsContainer = screen.getByTestId('cards-totals-by-currency');
    expect(totalsContainer.textContent).toContain('Soles (PEN)');
    expect(totalsContainer.textContent).toContain('Dólares (USD)');
    expect(totalsContainer.textContent?.indexOf('PEN')).toBeLessThan(
      totalsContainer.textContent?.indexOf('USD') ?? 0,
    );
  });

  it('creates and edits a credit card keeping currency immutable on edit', async () => {
    mockedCardsApi.list.mockResolvedValue({
      cards: [ACTIVE_PEN_CARD],
      totalsByCurrency: [],
    });
    mockedCardsApi.create.mockResolvedValueOnce({ card: ZERO_DEBT_USD_CARD });
    mockedCardsApi.update.mockResolvedValueOnce({
      card: { ...ACTIVE_PEN_CARD, name: 'Visa Oro Renombrada' },
    });

    render(<CardsPage />);

    await waitFor(() => {
      expect(screen.getByText('Visa Oro BCP')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Nueva tarjeta/i }));
    const createDialog = screen.getByRole('dialog');
    fireEvent.change(within(createDialog).getByLabelText('Nombre de la tarjeta'), {
      target: { value: 'Mastercard Black' },
    });
    fireEvent.change(within(createDialog).getByLabelText('Moneda'), {
      target: { value: 'USD' },
    });
    fireEvent.change(within(createDialog).getByLabelText('Línea de crédito'), {
      target: { value: '2000.00' },
    });
    fireEvent.click(within(createDialog).getByRole('button', { name: 'Crear tarjeta' }));

    await waitFor(() => {
      expect(mockedCardsApi.create).toHaveBeenCalledWith({
        name: 'Mastercard Black',
        currency: 'USD',
        creditLimit: '2000.00',
        billingCloseDay: 20,
        paymentDueDay: 5,
      });
    });

    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(screen.getByText(/Moneda \(inmutable\):/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Nombre de la tarjeta'), {
      target: { value: 'Visa Oro Renombrada' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => {
      expect(mockedCardsApi.update).toHaveBeenCalledWith(ACTIVE_PEN_CARD.id, {
        name: 'Visa Oro Renombrada',
      });
    });
  });

  it('disables Archive action when currentDebt > 0.00 and hides mutating actions on archived cards', async () => {
    mockedCardsApi.list.mockResolvedValueOnce({
      cards: [ACTIVE_PEN_CARD, ZERO_DEBT_USD_CARD, ARCHIVED_PEN_CARD],
      totalsByCurrency: [],
    });

    render(<CardsPage />);

    await waitFor(() => {
      expect(screen.getByText('Visa Antigua')).toBeInTheDocument();
    });

    const penCard = screen.getByTestId(`card-item-${ACTIVE_PEN_CARD.id}`);
    const penArchiveBtn = penCard.querySelector('button[disabled]');
    expect(penArchiveBtn).not.toBeNull();
    expect(penArchiveBtn?.textContent).toContain('Archivar');

    const archivedCard = screen.getByTestId(`card-item-${ARCHIVED_PEN_CARD.id}`);
    expect(archivedCard.querySelectorAll('button')).toHaveLength(0);
    expect(archivedCard.textContent).toContain('Ver detalle');
  });
});
