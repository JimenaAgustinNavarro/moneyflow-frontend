import * as React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CreditCardsWidget } from '../credit-cards-widget';
import { ApiError } from '@/lib/api-client';
import { cardsApi } from '@/lib/cards-api';
import type { ListCardsResponse } from '@/types/cards';

vi.mock('@/lib/cards-api', () => ({
  cardsApi: {
    list: vi.fn(),
  },
}));

const CARDS_RESPONSE: ListCardsResponse = {
  cards: [
    {
      id: 'card-pen-1',
      name: 'Visa Oro BCP',
      issuer: 'BCP',
      lastFour: '1234',
      currency: 'PEN',
      creditLimit: '5000.00',
      currentDebt: '1250.00',
      availableCredit: '3750.00',
      billingCloseDay: 20,
      paymentDueDay: 5,
      isArchived: false,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    },
    {
      id: 'card-usd-1',
      name: 'Amex Black USD',
      issuer: 'Interbank',
      lastFour: '9876',
      currency: 'USD',
      creditLimit: '2000.00',
      currentDebt: '500.00',
      availableCredit: '1500.00',
      billingCloseDay: 15,
      paymentDueDay: 2,
      isArchived: false,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    },
  ],
  totalsByCurrency: [
    {
      currency: 'USD',
      totalCreditLimit: '2000.00',
      totalCurrentDebt: '500.00',
      totalAvailableCredit: '1500.00',
      cardCount: 1,
    },
    {
      currency: 'PEN',
      totalCreditLimit: '5000.00',
      totalCurrentDebt: '1250.00',
      totalAvailableCredit: '3750.00',
      cardCount: 1,
    },
  ],
};

describe('CreditCardsWidget', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('muestra totales separados PEN primero y USD después, barra de utilización y enlaces', async () => {
    vi.mocked(cardsApi.list).mockResolvedValueOnce(CARDS_RESPONSE);

    render(<CreditCardsWidget />);

    await waitFor(() => {
      expect(screen.getByText('Visa Oro BCP')).toBeInTheDocument();
    });

    expect(cardsApi.list).toHaveBeenCalledWith({ includeArchived: false });

    const totals = screen.getByTestId('credit-cards-widget-totals');
    const totalsText = totals.textContent ?? '';
    expect(totalsText.indexOf('PEN:')).toBeLessThan(totalsText.indexOf('USD:'));
    expect(totalsText).toContain('S/ 1,250.00');
    expect(totalsText).toContain('$ 500.00');

    expect(screen.getByRole('link', { name: 'Ver todas' })).toHaveAttribute('href', '/cards');
    expect(screen.getByRole('link', { name: 'Visa Oro BCP' })).toHaveAttribute(
      'href',
      '/cards/card-pen-1',
    );
    expect(
      screen.getByRole('progressbar', { name: 'Utilización de Visa Oro BCP' }),
    ).toHaveAttribute('aria-valuenow', '25');
  });

  it('muestra estado vacío con CTA a /cards cuando no hay tarjetas activas', async () => {
    vi.mocked(cardsApi.list).mockResolvedValueOnce({
      cards: [],
      totalsByCurrency: [],
    });

    render(<CreditCardsWidget />);

    expect(
      await screen.findByText('No tienes tarjetas de crédito activas registradas.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /registrar tarjeta/i })).toHaveAttribute(
      'href',
      '/cards',
    );
  });

  it('muestra error y permite reintentar la carga', async () => {
    vi.mocked(cardsApi.list)
      .mockRejectedValueOnce(new ApiError(500, 'Internal Server Error', 'Error'))
      .mockResolvedValueOnce(CARDS_RESPONSE);

    render(<CreditCardsWidget />);

    expect(
      await screen.findByText(
        'El servicio no está disponible temporalmente. Inténtalo nuevamente en unos minutos.',
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() => {
      expect(screen.getByText('Visa Oro BCP')).toBeInTheDocument();
    });
  });
});
