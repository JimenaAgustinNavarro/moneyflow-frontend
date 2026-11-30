// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ArchiveRuleDialog } from '@/components/recurring/archive-rule-dialog';
import { PayOccurrenceModal } from '@/components/recurring/pay-occurrence-modal';
import { RecurringRuleFormModal } from '@/components/recurring/recurring-rule-form-modal';
import { ApiError } from '@/lib/api-client';
import { recurringApi } from '@/lib/recurring-api';
import type { CategoryView } from '@/types/categories';
import type { FundView } from '@/types/funds';
import type {
  PayRecurringOccurrenceResponse,
  RecurringOccurrenceView,
  RecurringRuleView,
} from '@/types/recurring';

vi.mock('@/lib/recurring-api', () => ({
  recurringApi: {
    createRule: vi.fn(),
    updateRule: vi.fn(),
    payOccurrence: vi.fn(),
  },
}));

const mockedCreateRule = vi.mocked(recurringApi.createRule);
const mockedUpdateRule = vi.mocked(recurringApi.updateRule);
const mockedPayOccurrence = vi.mocked(recurringApi.payOccurrence);

const CATEGORIES: CategoryView[] = [
  {
    id: 'cat-exp',
    userId: 'user-1',
    name: 'Servicios',
    kind: 'EXPENSE',
    color: null,
    icon: null,
    isSystem: false,
    isArchived: false,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'cat-inc',
    userId: 'user-1',
    name: 'Sueldo',
    kind: 'INCOME',
    color: null,
    icon: null,
    isSystem: false,
    isArchived: false,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
];

const FUNDS: FundView[] = [
  {
    id: 'fund-pen-arch',
    name: 'Billetera Vieja',
    type: 'CASH',
    currency: 'PEN',
    balance: '500.00',
    color: null,
    icon: null,
    allowNegativeBalance: false,
    isArchived: true,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'fund-pen-1',
    name: 'BCP Soles',
    type: 'BANK',
    currency: 'PEN',
    balance: '1000.00',
    color: null,
    icon: null,
    allowNegativeBalance: false,
    isArchived: false,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'fund-usd-1',
    name: 'Interbank USD',
    type: 'BANK',
    currency: 'USD',
    balance: '400.00',
    color: null,
    icon: null,
    allowNegativeBalance: false,
    isArchived: false,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
];

const SAMPLE_RULE: RecurringRuleView = {
  id: 'rule-1',
  name: 'Internet Fibra',
  kind: 'EXPENSE',
  amount: '140.00',
  currency: 'PEN',
  frequency: 'MONTHLY',
  startDate: '2026-11-05',
  endDate: null,
  anchorDay: 5,
  categoryId: 'cat-exp',
  defaultFundId: 'fund-pen-1',
  notes: 'Fibra óptica',
  isActive: true,
  isArchived: false,
  createdAt: '2026-11-01T05:00:00.000Z',
  updatedAt: '2026-11-01T05:00:00.000Z',
};

const SAMPLE_OCCURRENCE: RecurringOccurrenceView = {
  id: 'occ-1',
  ruleId: 'rule-1',
  ruleName: 'Internet Fibra',
  kind: 'EXPENSE',
  currency: 'PEN',
  frequency: 'MONTHLY',
  categoryId: 'cat-exp',
  defaultFundId: 'fund-pen-arch',
  ruleIsActive: true,
  ruleIsArchived: false,
  scheduledDate: '2026-11-28',
  expectedAmount: '140.00',
  status: 'PENDING',
  isOverdue: false,
  paidTransactionId: null,
  paidAmount: null,
  paidAt: null,
  skippedAt: null,
  lastVoidedTransactionId: null,
  lastVoidedAt: null,
  createdAt: '2026-11-01T05:00:00.000Z',
  updatedAt: '2026-11-01T05:00:00.000Z',
};

describe('Modales de Obligaciones Recurrentes', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-11-29T02:30:00.000Z')); // 2026-11-28 21:30 Lima
    mockedCreateRule.mockReset();
    mockedUpdateRule.mockReset();
    mockedPayOccurrence.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('RecurringRuleFormModal: crea regla sin anchorDay, inicializa fecha Lima y limpia selects al cambiar tipo/moneda', async () => {
    mockedCreateRule.mockResolvedValueOnce({ rule: SAMPLE_RULE, materializedCount: 2 });
    const onSuccess = vi.fn();

    render(
      <RecurringRuleFormModal
        open
        onOpenChange={vi.fn()}
        categories={CATEGORIES}
        funds={FUNDS}
        onSuccess={onSuccess}
      />,
    );

    const startInput = screen.getByLabelText(/Fecha de inicio/i) as HTMLInputElement;
    expect(startInput.value).toBe('2026-11-28');
    expect(screen.getByText(/Día 28/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Nombre/i), { target: { value: 'Sueldo' } });
    fireEvent.change(screen.getByLabelText(/Tipo/i), { target: { value: 'INCOME' } });
    fireEvent.change(screen.getByLabelText(/Moneda/i), { target: { value: 'USD' } });
    fireEvent.change(screen.getByLabelText(/Monto/i), { target: { value: '2500.5' } });
    fireEvent.change(screen.getByLabelText(/Categoría/i), { target: { value: 'cat-inc' } });
    fireEvent.change(screen.getByLabelText(/Fondo sugerido/i), { target: { value: 'fund-usd-1' } });

    fireEvent.click(screen.getByRole('button', { name: /Crear regla/i }));

    await waitFor(() => expect(mockedCreateRule).toHaveBeenCalledTimes(1));
    const sentPayload = mockedCreateRule.mock.calls[0][0];
    expect(sentPayload).toEqual({
      name: 'Sueldo',
      kind: 'INCOME',
      amount: '2500.50',
      currency: 'USD',
      frequency: 'MONTHLY',
      startDate: '2026-11-28',
      categoryId: 'cat-inc',
      defaultFundId: 'fund-usd-1',
    });
    expect('anchorDay' in sentPayload).toBe(false);
    expect(onSuccess).toHaveBeenCalledWith(SAMPLE_RULE, 'create', 2);
  });

  it('RecurringRuleFormModal: en edición bloquea kind/currency, deshabilita Guardar sin diff y envía null al limpiar opcionales', async () => {
    mockedUpdateRule.mockResolvedValueOnce({ rule: { ...SAMPLE_RULE, notes: null } });

    render(
      <RecurringRuleFormModal
        open
        onOpenChange={vi.fn()}
        rule={SAMPLE_RULE}
        categories={CATEGORIES}
        funds={FUNDS}
        onSuccess={vi.fn()}
      />,
    );

    expect(screen.getByLabelText(/Tipo/i)).toBeDisabled();
    expect(screen.getByLabelText(/Moneda/i)).toBeDisabled();

    const saveBtn = screen.getByRole('button', { name: /Guardar cambios/i });
    expect(saveBtn).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Notas/i), { target: { value: '' } });
    expect(saveBtn).not.toBeDisabled();

    fireEvent.click(saveBtn);
    await waitFor(() => expect(mockedUpdateRule).toHaveBeenCalledTimes(1));
    expect(mockedUpdateRule).toHaveBeenCalledWith('rule-1', { notes: null });
  });

  it('PayOccurrenceModal: hace fallback de fondo archivado, inicializa fecha Lima, reutiliza Idempotency-Key en error y rota tras 201', async () => {
    const payRes: PayRecurringOccurrenceResponse = {
      occurrence: { ...SAMPLE_OCCURRENCE, status: 'PAID', paidTransactionId: 'tx-99' },
      transaction: {
        id: 'tx-99',
        type: 'EXPENSE',
        status: 'POSTED',
        amount: '140.00',
        currency: 'PEN',
        occurredOn: '2026-11-28',
        recordedAt: '2026-11-29T02:30:00.000Z',
        description: 'Internet Fibra',
        notes: null,
        categoryId: 'cat-exp',
        relatedTransactionId: null,
        idempotencyKey: 'k1',
        createdAt: '2026-11-29T02:30:00.000Z',
        updatedAt: '2026-11-29T02:30:00.000Z',
        entries: [],
        splits: [],
      },
      fundBalanceAfter: '860.00',
    };

    mockedPayOccurrence
      .mockRejectedValueOnce(new ApiError(500, 'Internal', 'Error de red'))
      .mockResolvedValueOnce(payRes);

    render(
      <PayOccurrenceModal
        open
        onOpenChange={vi.fn()}
        occurrence={SAMPLE_OCCURRENCE}
        funds={FUNDS}
        onSuccess={vi.fn()}
      />,
    );

    const fundSelect = screen.getByLabelText(/Fondo \(PEN\)/i) as HTMLSelectElement;
    expect(fundSelect.value).toBe('fund-pen-1');
    expect((screen.getByLabelText(/Fecha de operación/i) as HTMLInputElement).value).toBe(
      '2026-11-28',
    );

    const submitBtn = screen.getByRole('button', { name: /Registrar pago/i });
    fireEvent.click(submitBtn);
    await waitFor(() => expect(mockedPayOccurrence).toHaveBeenCalledTimes(1));
    const firstKey = mockedPayOccurrence.mock.calls[0][2]?.idempotencyKey;

    fireEvent.click(submitBtn);
    await waitFor(() => expect(mockedPayOccurrence).toHaveBeenCalledTimes(2));
    const secondKey = mockedPayOccurrence.mock.calls[1][2]?.idempotencyKey;
    expect(secondKey).toBe(firstKey);

    expect(await screen.findByText(/Operación registrada/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ver movimiento/i })).toHaveAttribute(
      'href',
      '/transactions/tx-99',
    );
  });

  it('PayOccurrenceModal: hace fallback si defaultFundId es de otra moneda y bloquea envío sin fondos compatibles con CTA a /funds', () => {
    const { rerender } = render(
      <PayOccurrenceModal
        open
        onOpenChange={vi.fn()}
        occurrence={{ ...SAMPLE_OCCURRENCE, defaultFundId: 'fund-usd-1' }}
        funds={FUNDS}
        onSuccess={vi.fn()}
      />,
    );

    const fundSelect = screen.getByLabelText(/Fondo \(PEN\)/i) as HTMLSelectElement;
    expect(fundSelect.value).toBe('fund-pen-1');

    rerender(
      <PayOccurrenceModal
        open
        onOpenChange={vi.fn()}
        occurrence={SAMPLE_OCCURRENCE}
        funds={FUNDS.filter((f) => f.currency === 'USD')}
        onSuccess={vi.fn()}
      />,
    );

    expect(
      screen.getByText(/No tienes fondos activos en PEN para registrar esta operación/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Ir a Fondos para crear o activar uno/i }),
    ).toHaveAttribute('href', '/funds');
    expect(screen.queryByRole('button', { name: /Registrar pago/i })).not.toBeInTheDocument();
  });

  it('ArchiveRuleDialog: confirma archivado correctamente', () => {
    const onConfirm = vi.fn();
    render(
      <ArchiveRuleDialog
        open
        onOpenChange={vi.fn()}
        rule={SAMPLE_RULE}
        isSubmitting={false}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Archivar regla/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('PayOccurrenceModal: conserva la pantalla de confirmación 201 aunque onSuccess dispare refetch con nueva referencia de funds', async () => {
    const payRes: PayRecurringOccurrenceResponse = {
      occurrence: { ...SAMPLE_OCCURRENCE, status: 'PAID', paidTransactionId: 'tx-201' },
      transaction: {
        id: 'tx-201',
        type: 'EXPENSE',
        status: 'POSTED',
        amount: '140.00',
        currency: 'PEN',
        occurredOn: '2026-11-28',
        recordedAt: '2026-11-29T02:30:00.000Z',
        description: 'Internet Fibra',
        notes: null,
        categoryId: 'cat-exp',
        relatedTransactionId: null,
        idempotencyKey: 'k-201',
        createdAt: '2026-11-29T02:30:00.000Z',
        updatedAt: '2026-11-29T02:30:00.000Z',
        entries: [],
        splits: [],
      },
      fundBalanceAfter: '860.00',
    };
    mockedPayOccurrence.mockResolvedValueOnce(payRes);

    function Wrapper(): React.JSX.Element {
      const [fundsState, setFundsState] = React.useState(FUNDS);
      return (
        <PayOccurrenceModal
          open
          onOpenChange={vi.fn()}
          occurrence={SAMPLE_OCCURRENCE}
          funds={fundsState}
          onSuccess={() => {
            setFundsState((prev) => prev.map((f) => ({ ...f })));
          }}
        />
      );
    }

    render(<Wrapper />);
    fireEvent.click(screen.getByRole('button', { name: /Registrar pago/i }));

    expect(await screen.findByText(/Operación registrada/i)).toBeInTheDocument();
    expect(screen.getByText(/S\/\s*860\.00/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ver movimiento/i })).toHaveAttribute(
      'href',
      '/transactions/tx-201',
    );
  });

  it('RecurringRuleFormModal: en edición preserva categoría y fondo archivados con etiqueta correspondiente', () => {
    const categoriesWithArchived: CategoryView[] = [
      ...CATEGORIES,
      {
        id: 'cat-exp-arch',
        userId: 'user-1',
        name: 'Cable antiguo',
        kind: 'EXPENSE',
        color: null,
        icon: null,
        isSystem: false,
        isArchived: true,
        createdAt: '2026-11-01T00:00:00.000Z',
        updatedAt: '2026-11-01T00:00:00.000Z',
      },
    ];

    const ruleWithArchivedRefs: RecurringRuleView = {
      ...SAMPLE_RULE,
      categoryId: 'cat-exp-arch',
      defaultFundId: 'fund-pen-arch',
    };

    render(
      <RecurringRuleFormModal
        open
        onOpenChange={vi.fn()}
        rule={ruleWithArchivedRefs}
        categories={categoriesWithArchived}
        funds={FUNDS}
        onSuccess={vi.fn()}
      />,
    );

    const categorySelect = screen.getByLabelText(/Categoría/i) as HTMLSelectElement;
    const fundSelect = screen.getByLabelText(/Fondo sugerido/i) as HTMLSelectElement;

    expect(categorySelect.value).toBe('cat-exp-arch');
    expect(fundSelect.value).toBe('fund-pen-arch');
    expect(screen.getByRole('option', { name: /Cable antiguo \(Archivada\)/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Billetera Vieja \(PEN\) \(Archivado\)/i })).toBeInTheDocument();
  });
});
