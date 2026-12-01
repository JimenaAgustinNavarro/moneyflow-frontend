import * as React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CardPaymentModal } from '../card-payment-modal';
import { ApiError } from '@/lib/api-client';
import { cardsApi } from '@/lib/cards-api';
import type { CardView, RecordCardPaymentResponse } from '@/types/cards';
import type { FundView } from '@/types/funds';

vi.mock('@/lib/cards-api', () => ({
  cardsApi: {
    recordPayment: vi.fn(),
  },
}));

const BASE_CARD: CardView = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Visa Oro BCP',
  issuer: 'BCP',
  lastFour: '1234',
  currency: 'PEN',
  creditLimit: '5000.00',
  currentDebt: '600.00',
  availableCredit: '4400.00',
  billingCloseDay: 20,
  paymentDueDay: 5,
  isArchived: false,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};

const FUNDS: FundView[] = [
  {
    id: 'fund-usd',
    name: 'Ahorros USD',
    type: 'SAVINGS',
    currency: 'USD',
    color: '#1D4ED8',
    icon: 'PiggyBank',
    allowNegativeBalance: false,
    isArchived: false,
    balance: '1000.00',
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'fund-pen-archived',
    name: 'Fondo Archivado PEN',
    type: 'BANK',
    currency: 'PEN',
    color: '#64748B',
    icon: 'Landmark',
    allowNegativeBalance: false,
    isArchived: true,
    balance: '900.00',
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'fund-pen-active',
    name: 'Cuenta Sueldo BCP',
    type: 'BANK',
    currency: 'PEN',
    color: '#0F766E',
    icon: 'Landmark',
    allowNegativeBalance: false,
    isArchived: false,
    balance: '450.00',
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
];

describe('CardPaymentModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('filtra solo fondos activos de la misma moneda y bloquea sobrepago / sobregiro', async () => {
    render(
      <CardPaymentModal
        open={true}
        onOpenChange={vi.fn()}
        card={BASE_CARD}
        funds={FUNDS}
        onSuccess={vi.fn()}
      />,
    );

    const fundSelect = screen.getByLabelText(/fondo de origen/i) as HTMLSelectElement;
    const optionLabels = Array.from(fundSelect.options).map((opt) => opt.textContent);
    expect(optionLabels).toHaveLength(1);
    expect(optionLabels[0]).toContain('Cuenta Sueldo BCP');

    const submitBtn = screen.getByRole('button', { name: /registrar pago/i });

    // Default amount is 600.00 which exceeds fund balance 450.00 -> overdraft alert
    expect(await screen.findByTestId('card-payment-overdraft-alert')).toBeInTheDocument();
    expect(submitBtn).toBeDisabled();

    // Sobrepago (> 600.00)
    fireEvent.change(screen.getByLabelText(/monto/i), { target: { value: '600.01' } });
    expect(await screen.findByTestId('card-payment-overdebt-alert')).toBeInTheDocument();
    expect(submitBtn).toBeDisabled();
  });

  it('traduce al español el error "Insufficient balance in fund" usando domain: cards', async () => {
    const highBalanceFund: FundView = {
      ...FUNDS[2],
      balance: '1200.00',
    };

    vi.mocked(cardsApi.recordPayment).mockRejectedValueOnce(
      new ApiError(409, 'Conflict', 'Insufficient balance in fund'),
    );

    render(
      <CardPaymentModal
        open={true}
        onOpenChange={vi.fn()}
        card={BASE_CARD}
        funds={[highBalanceFund]}
        onSuccess={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText(/monto/i), { target: { value: '200.00' } });
    fireEvent.click(screen.getByRole('button', { name: /registrar pago/i }));

    expect(await screen.findByTestId('card-payment-submit-error')).toHaveTextContent(
      'El fondo seleccionado no tiene saldo suficiente para esta operación.',
    );
  });

  it('conserva confirmationResult cuando onSuccess dispara rerender con nuevas referencias tras el 201', async () => {
    const highBalanceFund: FundView = {
      ...FUNDS[2],
      balance: '1200.00',
    };

    const paymentResponse: RecordCardPaymentResponse = {
      operation: {
        id: 'op-pay-1',
        creditCardId: BASE_CARD.id,
        transactionId: 'tx-pay-1',
        kind: 'PAYMENT',
        status: 'POSTED',
        amount: '250.00',
        currency: 'PEN',
        occurredOn: '2026-11-24',
        description: 'Pago Visa Oro BCP',
        notes: null,
        categoryId: null,
        fundId: highBalanceFund.id,
        installmentsCount: null,
        createdAt: '2026-11-24T15:00:00.000Z',
        updatedAt: '2026-11-24T15:00:00.000Z',
      },
      transaction: {
        id: 'tx-pay-1',
        type: 'CARD_PAYMENT',
        status: 'POSTED',
        amount: '250.00',
        currency: 'PEN',
        occurredOn: '2026-11-24',
        recordedAt: '2026-11-24T15:00:00.000Z',
        description: 'Pago Visa Oro BCP',
        notes: null,
        categoryId: null,
        relatedTransactionId: null,
        idempotencyKey: 'idem-pay-1',
        createdAt: '2026-11-24T15:00:00.000Z',
        updatedAt: '2026-11-24T15:00:00.000Z',
        entries: [
          {
            id: 'entry-pay-1',
            fundId: highBalanceFund.id,
            signedAmount: '-250.00',
            currency: 'PEN',
            occurredOn: '2026-11-24',
            createdAt: '2026-11-24T15:00:00.000Z',
          },
        ],
        splits: [],
      },
      card: {
        ...BASE_CARD,
        currentDebt: '350.00',
        availableCredit: '4650.00',
      },
      fundBalanceAfter: '950.00',
    };

    vi.mocked(cardsApi.recordPayment).mockResolvedValueOnce(paymentResponse);

    function Harness(): React.JSX.Element {
      const [cardState, setCardState] = React.useState(BASE_CARD);
      const [fundsState, setFundsState] = React.useState<FundView[]>([highBalanceFund]);

      return (
        <CardPaymentModal
          open={true}
          onOpenChange={vi.fn()}
          card={cardState}
          funds={fundsState}
          onSuccess={() => {
            setCardState({
              ...BASE_CARD,
              currentDebt: '350.00',
              availableCredit: '4650.00',
            });
            setFundsState([{ ...highBalanceFund, balance: '950.00' }]);
          }}
        />
      );
    }

    render(<Harness />);

    fireEvent.change(screen.getByLabelText(/monto/i), { target: { value: '250.00' } });
    fireEvent.click(screen.getByRole('button', { name: /registrar pago/i }));

    await waitFor(() => {
      expect(screen.getByTestId('card-payment-confirmation')).toBeInTheDocument();
    });

    expect(screen.getByTestId('card-payment-confirmation')).toHaveTextContent('S/ 350.00');
    expect(screen.getByTestId('card-payment-confirmation')).toHaveTextContent('S/ 950.00');
    expect(screen.getByRole('link', { name: /ver movimiento/i })).toHaveAttribute(
      'href',
      '/transactions/tx-pay-1',
    );
  });
});
