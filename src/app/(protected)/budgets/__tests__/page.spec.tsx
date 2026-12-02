import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ApiError } from '@/lib/api-client';
import { budgetsApi } from '@/lib/budgets-api';
import { categoriesApi } from '@/lib/categories-api';
import type {
  BudgetView,
  CopyBudgetsResponse,
  ListBudgetsResponse,
} from '@/types/budgets';
import type { CategoryView } from '@/types/categories';
import BudgetsPage from '../page';

vi.mock('@/lib/budgets-api', () => ({
  budgetsApi: {
    list: vi.fn(),
    create: vi.fn(),
    copyFromPrevious: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('@/lib/categories-api', () => ({
  categoriesApi: {
    list: vi.fn(),
  },
}));

const EXPENSE_CATEGORIES: CategoryView[] = [
  {
    id: '33333333-3333-4333-8333-333333333333',
    userId: null,
    name: 'Alimentación',
    kind: 'EXPENSE',
    color: '#10B981',
    icon: 'utensils',
    isSystem: true,
    isArchived: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: '44444444-4444-4444-8444-444444444444',
    userId: 'user-1',
    name: 'Transporte',
    kind: 'EXPENSE',
    color: '#3B82F6',
    icon: 'car',
    isSystem: false,
    isArchived: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

const BUDGET_WARNING: BudgetView = {
  id: '66666666-6666-4666-8666-666666666666',
  categoryId: '33333333-3333-4333-8333-333333333333',
  categoryName: 'Alimentación',
  categoryColor: '#10B981',
  categoryIcon: 'utensils',
  categoryIsArchived: false,
  currency: 'PEN',
  yearMonth: '2026-03',
  amount: '500.00',
  alertThresholdPercent: 80,
  spentAmount: '400.00',
  remainingAmount: '100.00',
  exceededAmount: '0.00',
  usagePercent: '80.00',
  alertStatus: 'WARNING',
  createdAt: '2026-03-01T10:00:00.000Z',
  updatedAt: '2026-03-01T10:00:00.000Z',
};

const BUDGET_EXCEEDED_ARCHIVED: BudgetView = {
  id: '77777777-7777-4777-8777-777777777777',
  categoryId: '55555555-5555-4555-8555-555555555555',
  categoryName: 'Streaming Antiguo',
  categoryColor: '#EF4444',
  categoryIcon: 'tv',
  categoryIsArchived: true,
  currency: 'USD',
  yearMonth: '2026-03',
  amount: '100.00',
  alertThresholdPercent: 80,
  spentAmount: '125.00',
  remainingAmount: '0.00',
  exceededAmount: '25.00',
  usagePercent: '125.00',
  alertStatus: 'EXCEEDED',
  createdAt: '2026-03-01T10:00:00.000Z',
  updatedAt: '2026-03-01T10:00:00.000Z',
};

const BUDGET_OK: BudgetView = {
  id: '88888888-8888-4888-8888-888888888888',
  categoryId: '44444444-4444-4444-8444-444444444444',
  categoryName: 'Transporte',
  categoryColor: '#3B82F6',
  categoryIcon: 'car',
  categoryIsArchived: false,
  currency: 'PEN',
  yearMonth: '2026-03',
  amount: '300.00',
  alertThresholdPercent: 80,
  spentAmount: '120.00',
  remainingAmount: '180.00',
  exceededAmount: '0.00',
  usagePercent: '40.00',
  alertStatus: 'OK',
  createdAt: '2026-03-01T10:00:00.000Z',
  updatedAt: '2026-03-01T10:00:00.000Z',
};

const MARCH_RESPONSE: ListBudgetsResponse = {
  yearMonth: '2026-03',
  budgets: [BUDGET_WARNING, BUDGET_OK, BUDGET_EXCEEDED_ARCHIVED],
  totalsByCurrency: [
    {
      currency: 'USD',
      totalBudgeted: '100.00',
      totalSpent: '125.00',
      totalRemaining: '0.00',
      totalExceeded: '25.00',
      usagePercent: '125.00',
      budgetCount: 1,
      warningCount: 0,
      exceededCount: 1,
    },
    {
      currency: 'PEN',
      totalBudgeted: '800.00',
      totalSpent: '520.00',
      totalRemaining: '280.00',
      totalExceeded: '0.00',
      usagePercent: '65.00',
      budgetCount: 2,
      warningCount: 1,
      exceededCount: 0,
    },
  ],
};

describe('BudgetsPage (/budgets)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    // Ventana crítica: 2026-03-31 22:30 en America/Lima (2026-04-01 03:30 UTC)
    vi.setSystemTime(new Date('2026-04-01T03:30:00.000Z'));

    vi.mocked(categoriesApi.list).mockResolvedValue({ categories: EXPENSE_CATEGORIES });
    vi.mocked(budgetsApi.list).mockResolvedValue(MARCH_RESPONSE);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('usa el mes actual en America/Lima en ventana 19:00-23:59 y renderiza tarjetas resumen PEN antes que USD', async () => {
    render(<BudgetsPage />);

    await waitFor(() => {
      expect(budgetsApi.list).toHaveBeenCalledWith({
        yearMonth: '2026-03',
        currency: undefined,
      });
    });

    expect(screen.getByText('Marzo 2026')).toBeInTheDocument();

    const summaryRegion = screen.getByLabelText('Resumen por moneda');
    const summaryTitles = within(summaryRegion)
      .getAllByRole('heading')
      .map((heading) => heading.textContent);
    expect(summaryTitles).toEqual(['Resumen PEN', 'Resumen USD']);
    expect(screen.getByText('S/ 800.00')).toBeInTheDocument();
    expect(screen.getByText('$ 25.00')).toBeInTheDocument();
  });

  it('renderiza estados OK, WARNING y EXCEEDED con barra capped en 100% para 125.00% y etiqueta de categoría archivada', async () => {
    render(<BudgetsPage />);

    await waitFor(() => {
      expect(screen.getByText('Alimentación')).toBeInTheDocument();
    });

    expect(screen.getByText('En rango')).toBeInTheDocument();
    expect(screen.getByText('Cerca del límite')).toBeInTheDocument();
    const archivedCard = screen.getByTestId('budget-card-77777777-7777-4777-8777-777777777777');
    expect(within(archivedCard).getByText('Excedido')).toBeInTheDocument();
    expect(within(archivedCard).getByText('Categoría archivada')).toBeInTheDocument();
    expect(within(archivedCard).getByText('125.00%')).toBeInTheDocument();

    const archivedBar = screen.getByRole('progressbar', {
      name: 'Consumo de Streaming Antiguo',
    });
    expect(archivedBar).toHaveAttribute('aria-valuenow', '100');
  });

  it('navega al mes anterior/siguiente y aplica filtro por moneda', async () => {
    render(<BudgetsPage />);

    await waitFor(() => {
      expect(budgetsApi.list).toHaveBeenCalledWith({
        yearMonth: '2026-03',
        currency: undefined,
      });
    });

    fireEvent.click(screen.getByRole('button', { name: 'Mes anterior' }));
    await waitFor(() => {
      expect(budgetsApi.list).toHaveBeenCalledWith({
        yearMonth: '2026-02',
        currency: undefined,
      });
    });

    fireEvent.click(screen.getByRole('tab', { name: 'USD' }));
    await waitFor(() => {
      expect(budgetsApi.list).toHaveBeenCalledWith({
        yearMonth: '2026-02',
        currency: 'USD',
      });
    });
  });

  it('crea un presupuesto ofreciendo solo categorías EXPENSE activas y muestra error 409 si es duplicado', async () => {
    vi.mocked(budgetsApi.create).mockRejectedValueOnce(
      new ApiError(
        409,
        'Conflict',
        'A budget already exists for this category, currency, and yearMonth',
      ),
    );

    render(<BudgetsPage />);
    await waitFor(() => {
      expect(categoriesApi.list).toHaveBeenCalledWith({
        kind: 'EXPENSE',
        includeArchived: false,
      });
    });

    fireEvent.click(screen.getByRole('button', { name: 'Nuevo presupuesto' }));
    const dialog = screen.getByRole('dialog');

    fireEvent.change(within(dialog).getByLabelText('Monto límite'), {
      target: { value: '450.00' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Crear presupuesto' }));

    await waitFor(() => {
      expect(
        within(dialog).getByText('Ya existe un presupuesto para esta categoría, moneda y mes.'),
      ).toBeInTheDocument();
    });

    vi.mocked(budgetsApi.create).mockResolvedValueOnce({ budget: BUDGET_OK });
    fireEvent.change(within(dialog).getByLabelText('Categoría de gasto'), {
      target: { value: '44444444-4444-4444-8444-444444444444' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Crear presupuesto' }));

    await waitFor(() => {
      expect(budgetsApi.create).toHaveBeenLastCalledWith({
        categoryId: '44444444-4444-4444-8444-444444444444',
        currency: 'PEN',
        yearMonth: '2026-03',
        amount: '450.00',
        alertThresholdPercent: 80,
      });
    });
  });

  it('permite editar monto/umbral incluso en presupuestos con categoría archivada', async () => {
    vi.mocked(budgetsApi.update).mockResolvedValueOnce({
      budget: {
        ...BUDGET_EXCEEDED_ARCHIVED,
        amount: '150.00',
        remainingAmount: '25.00',
        exceededAmount: '0.00',
        usagePercent: '83.33',
        alertStatus: 'WARNING',
      },
    });

    render(<BudgetsPage />);

    await waitFor(() => {
      expect(screen.getByText('Streaming Antiguo')).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Editar presupuesto de Streaming Antiguo' }),
    );

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Categoría archivada')).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText('Monto límite (USD)'), {
      target: { value: '150.00' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => {
      expect(budgetsApi.update).toHaveBeenCalledWith(
        '77777777-7777-4777-8777-777777777777',
        { amount: '150.00' },
      );
    });
  });

  it('elimina un presupuesto tras confirmar en el diálogo', async () => {
    vi.mocked(budgetsApi.delete).mockResolvedValueOnce({
      deleted: true,
      id: '88888888-8888-4888-8888-888888888888',
    });

    render(<BudgetsPage />);

    await waitFor(() => {
      expect(screen.getByText('Transporte')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar presupuesto de Transporte' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar presupuesto' }));

    await waitFor(() => {
      expect(budgetsApi.delete).toHaveBeenCalledWith(
        '88888888-8888-4888-8888-888888888888',
      );
    });
  });

  it('copia presupuestos del mes anterior y muestra resumen de creados y omitidos', async () => {
    const copyResponse: CopyBudgetsResponse = {
      sourceYearMonth: '2026-02',
      targetYearMonth: '2026-03',
      createdCount: 1,
      skippedExistingCount: 1,
      skippedInactiveCategoryCount: 1,
      createdBudgets: [BUDGET_OK],
    };
    vi.mocked(budgetsApi.copyFromPrevious).mockResolvedValueOnce(copyResponse);

    render(<BudgetsPage />);

    await waitFor(() => {
      expect(screen.getByText('Alimentación')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Copiar del mes anterior' }));

    await waitFor(() => {
      expect(budgetsApi.copyFromPrevious).toHaveBeenCalledWith({
        targetYearMonth: '2026-03',
      });
      expect(
        screen.getByText(
          'Se copió 1 presupuesto de Febrero 2026 a Marzo 2026. (1 omitido por ya existir, 1 omitido por categoría archivada).',
        ),
      ).toBeInTheDocument();
    });
  });
});
