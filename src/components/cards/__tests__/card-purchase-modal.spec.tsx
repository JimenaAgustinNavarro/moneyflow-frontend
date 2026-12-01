import * as React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CardPurchaseModal } from '../card-purchase-modal';
import { cardsApi } from '@/lib/cards-api';
import type { CardView, RecordCardPurchaseResponse } from '@/types/cards';
import type { CategoryView } from '@/types/categories';

vi.mock('@/lib/cards-api', () => ({
  cardsApi: {
    recordPurchase: vi.fn(),
  },
}));

const BASE_CARD: CardView = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Visa Oro BCP',
  issuer: 'BCP',
  lastFour: '1234',
  currency: 'PEN',
  creditLimit: '5000.00',
  currentDebt: '500.00',
  availableCredit: '4500.00',
  billingCloseDay: 20,
  paymentDueDay: 5,
  isArchived: false,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};

const CATEGORIES: CategoryView[] = [
  {
    id: 'cat-income',
    userId: null,
    name: 'Sueldo',
    kind: 'INCOME',
    color: '#10B981',
    icon: 'wallet',
    isSystem: true,
    isArchived: false,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'cat-archived',
    userId: null,
    name: 'Gasto Archivado',
    kind: 'EXPENSE',
    color: '#64748B',
    icon: 'archive',
    isSystem: false,
    isArchived: true,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'cat-food',
    userId: null,
    name: 'Alimentación',
    kind: 'EXPENSE',
    color: '#EF4444',
    icon: 'shopping-cart',
    isSystem: true,
    isArchived: false,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
];

describe('CardPurchaseModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('filtra solo categorías EXPENSE activas y muestra prorrateo BigInt para 100.00 / 3 cuotas', async () => {
    render(
      <CardPurchaseModal
        open={true}
        onOpenChange={vi.fn()}
        card={BASE_CARD}
        categories={CATEGORIES}
        onSuccess={vi.fn()}
      />,
    );

    const categorySelect = screen.getByLabelText(/categoría de gasto/i) as HTMLSelectElement;
    const optionLabels = Array.from(categorySelect.options).map((opt) => opt.textContent);
    expect(optionLabels).toEqual(['Alimentación']);

    fireEvent.change(screen.getByLabelText(/monto/i), { target: { value: '100.00' } });
    fireEvent.change(screen.getByLabelText(/cuotas/i), { target: { value: '3' } });

    const preview = await screen.findByTestId('card-purchase-installments-preview');
    expect(preview).toHaveTextContent('S/ 33.34');
    expect(preview).toHaveTextContent('S/ 33.33');
  });

  it('bloquea en UI por sobrecupo y por monto menor a 0.01 por cuota', async () => {
    render(
      <CardPurchaseModal
        open={true}
        onOpenChange={vi.fn()}
        card={BASE_CARD}
        categories={CATEGORIES}
        onSuccess={vi.fn()}
      />,
    );

    const submitBtn = screen.getByRole('button', { name: /registrar compra/i });

    // Sobrecupo (> 4500.00)
    fireEvent.change(screen.getByLabelText(/monto/i), { target: { value: '4500.01' } });
    expect(await screen.findByTestId('card-purchase-overlimit-alert')).toBeInTheDocument();
    expect(submitBtn).toBeDisabled();

    // Monto < cuotas * 0.01 (0.05 en 6 cuotas)
    fireEvent.change(screen.getByLabelText(/monto/i), { target: { value: '0.05' } });
    fireEvent.change(screen.getByLabelText(/cuotas/i), { target: { value: '6' } });
    expect(await screen.findByTestId('card-purchase-min-installment-alert')).toBeInTheDocument();
    expect(submitBtn).toBeDisabled();
  });

  it('conserva confirmationResult cuando onSuccess dispara rerender con nuevas referencias tras el 201', async () => {
    const purchaseResponse: RecordCardPurchaseResponse = {
      operation: {
        id: 'op-purchase-1',
        creditCardId: BASE_CARD.id,
        transactionId: 'tx-purchase-1',
        kind: 'PURCHASE',
        status: 'POSTED',
        amount: '300.00',
        currency: 'PEN',
        occurredOn: '2026-11-24',
        description: 'Supermercado',
        notes: null,
        categoryId: 'cat-food',
        fundId: null,
        installmentsCount: 3,
        createdAt: '2026-11-24T15:00:00.000Z',
        updatedAt: '2026-11-24T15:00:00.000Z',
      },
      installments: [
        {
          id: 'inst-1',
          operationId: 'op-purchase-1',
          creditCardId: BASE_CARD.id,
          installmentNumber: 1,
          totalInstallments: 3,
          amount: '100.00',
          currency: 'PEN',
          billingStart: '2026-11-21',
          billingEnd: '2026-12-20',
          paymentDueDate: '2027-01-05',
          status: 'SCHEDULED',
          createdAt: '2026-11-24T15:00:00.000Z',
          updatedAt: '2026-11-24T15:00:00.000Z',
        },
        {
          id: 'inst-2',
          operationId: 'op-purchase-1',
          creditCardId: BASE_CARD.id,
          installmentNumber: 2,
          totalInstallments: 3,
          amount: '100.00',
          currency: 'PEN',
          billingStart: '2026-12-21',
          billingEnd: '2027-01-20',
          paymentDueDate: '2027-02-05',
          status: 'SCHEDULED',
          createdAt: '2026-11-24T15:00:00.000Z',
          updatedAt: '2026-11-24T15:00:00.000Z',
        },
        {
          id: 'inst-3',
          operationId: 'op-purchase-1',
          creditCardId: BASE_CARD.id,
          installmentNumber: 3,
          totalInstallments: 3,
          amount: '100.00',
          currency: 'PEN',
          billingStart: '2027-01-21',
          billingEnd: '2027-02-20',
          paymentDueDate: '2027-03-05',
          status: 'SCHEDULED',
          createdAt: '2026-11-24T15:00:00.000Z',
          updatedAt: '2026-11-24T15:00:00.000Z',
        },
      ],
      transaction: {
        id: 'tx-purchase-1',
        type: 'EXPENSE',
        status: 'POSTED',
        amount: '300.00',
        currency: 'PEN',
        occurredOn: '2026-11-24',
        recordedAt: '2026-11-24T15:00:00.000Z',
        description: 'Supermercado',
        notes: null,
        categoryId: 'cat-food',
        relatedTransactionId: null,
        idempotencyKey: 'idem-purchase-1',
        createdAt: '2026-11-24T15:00:00.000Z',
        updatedAt: '2026-11-24T15:00:00.000Z',
        entries: [],
        splits: [],
      },
      card: {
        ...BASE_CARD,
        currentDebt: '800.00',
        availableCredit: '4200.00',
      },
    };

    vi.mocked(cardsApi.recordPurchase).mockResolvedValueOnce(purchaseResponse);

    function Harness(): React.JSX.Element {
      const [cardState, setCardState] = React.useState(BASE_CARD);
      const [catsState, setCatsState] = React.useState(CATEGORIES);

      return (
        <CardPurchaseModal
          open={true}
          onOpenChange={vi.fn()}
          card={cardState}
          categories={catsState}
          onSuccess={() => {
            setCardState({
              ...BASE_CARD,
              currentDebt: '800.00',
              availableCredit: '4200.00',
            });
            setCatsState([...CATEGORIES]);
          }}
        />
      );
    }

    render(<Harness />);

    fireEvent.change(screen.getByLabelText(/monto/i), { target: { value: '300.00' } });
    fireEvent.change(screen.getByLabelText(/cuotas/i), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText(/descripción/i), {
      target: { value: 'Supermercado' },
    });
    fireEvent.click(screen.getByRole('button', { name: /registrar compra/i }));

    await waitFor(() => {
      expect(screen.getByTestId('card-purchase-confirmation')).toBeInTheDocument();
    });

    expect(screen.getByTestId('card-purchase-confirmation')).toHaveTextContent('S/ 800.00');
    expect(screen.getByTestId('card-purchase-confirmation')).toHaveTextContent('S/ 4,200.00');
    expect(screen.getByRole('link', { name: /ver movimiento/i })).toHaveAttribute(
      'href',
      '/transactions/tx-purchase-1',
    );
  });
});
