import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ApiError } from '@/lib/api-client';
import { budgetsApi } from '@/lib/budgets-api';
import type { BudgetView, ListBudgetsResponse } from '@/types/budgets';
import { BudgetAlertsWidget } from '../budget-alerts-widget';

vi.mock('@/lib/budgets-api', () => ({
  budgetsApi: {
    list: vi.fn(),
  },
}));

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
  spentAmount: '420.00',
  remainingAmount: '80.00',
  exceededAmount: '0.00',
  usagePercent: '84.00',
  alertStatus: 'WARNING',
  createdAt: '2026-03-01T10:00:00.000Z',
  updatedAt: '2026-03-01T10:00:00.000Z',
};

const BUDGET_EXCEEDED: BudgetView = {
  id: '77777777-7777-4777-8777-777777777777',
  categoryId: '55555555-5555-4555-8555-555555555555',
  categoryName: 'Suscripciones',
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

describe('BudgetAlertsWidget', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    // Ventana crítica 19:00-23:59 Lima: 2026-03-31 22:30 Lima = 2026-04-01 03:30 UTC
    vi.setSystemTime(new Date('2026-04-01T03:30:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('consulta el mes actual en America/Lima (ventana 19:00-23:59) y prioriza alertas EXCEEDED y WARNING con barra capped en 100%', async () => {
    const response: ListBudgetsResponse = {
      yearMonth: '2026-03',
      budgets: [BUDGET_OK, BUDGET_WARNING, BUDGET_EXCEEDED],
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
          totalSpent: '540.00',
          totalRemaining: '260.00',
          totalExceeded: '0.00',
          usagePercent: '67.50',
          budgetCount: 2,
          warningCount: 1,
          exceededCount: 0,
        },
      ],
    };
    vi.mocked(budgetsApi.list).mockResolvedValueOnce(response);

    render(<BudgetAlertsWidget />);

    await waitFor(() => {
      expect(budgetsApi.list).toHaveBeenCalledWith({ yearMonth: '2026-03' });
    });

    expect(screen.getByText('Suscripciones')).toBeInTheDocument();
    expect(screen.getByText('Alimentación')).toBeInTheDocument();
    expect(screen.queryByText('Transporte')).not.toBeInTheDocument();

    const exceededBar = screen.getByRole('progressbar', { name: 'Consumo de Suscripciones' });
    expect(exceededBar).toHaveAttribute('aria-valuenow', '100');

    const totalsBox = screen.getByTestId('budget-alerts-widget-totals');
    expect(totalsBox.textContent).toMatch(/PEN:.*USD:/);
  });

  it('muestra resumen compacto PEN antes que USD y enlace a /budgets cuando todos los presupuestos están en estado OK', async () => {
    vi.mocked(budgetsApi.list).mockResolvedValueOnce({
      yearMonth: '2026-03',
      budgets: [BUDGET_OK],
      totalsByCurrency: [
        {
          currency: 'USD',
          totalBudgeted: '100.00',
          totalSpent: '20.00',
          totalRemaining: '80.00',
          totalExceeded: '0.00',
          usagePercent: '20.00',
          budgetCount: 1,
          warningCount: 0,
          exceededCount: 0,
        },
        {
          currency: 'PEN',
          totalBudgeted: '300.00',
          totalSpent: '120.00',
          totalRemaining: '180.00',
          totalExceeded: '0.00',
          usagePercent: '40.00',
          budgetCount: 1,
          warningCount: 0,
          exceededCount: 0,
        },
      ],
    });

    render(<BudgetAlertsWidget />);

    const summary = await screen.findByTestId('budget-alerts-all-ok');
    expect(summary).toHaveTextContent(
      'Todos tus presupuestos (1) están dentro del rango esperado.',
    );
    expect(summary.textContent).toMatch(/PEN:.*USD:/);

    const detailLink = screen.getByRole('link', { name: 'Ver detalle mensual' });
    expect(detailLink).toHaveAttribute('href', '/budgets');
  });

  it('muestra estado vacío con enlace directo a /budgets cuando no existen presupuestos', async () => {
    vi.mocked(budgetsApi.list).mockResolvedValueOnce({
      yearMonth: '2026-03',
      budgets: [],
      totalsByCurrency: [],
    });

    render(<BudgetAlertsWidget />);

    expect(
      await screen.findByText('No tienes presupuestos configurados para Marzo 2026.'),
    ).toBeInTheDocument();

    const configureLink = screen.getByRole('link', { name: 'Configurar presupuestos' });
    expect(configureLink).toHaveAttribute('href', '/budgets');
  });

  it('muestra error aislado con botón Reintentar y recarga exitosamente', async () => {
    vi.mocked(budgetsApi.list)
      .mockRejectedValueOnce(new ApiError(500, 'Internal Server Error', 'Error interno'))
      .mockResolvedValueOnce({
        yearMonth: '2026-03',
        budgets: [BUDGET_WARNING],
        totalsByCurrency: [],
      });

    render(<BudgetAlertsWidget />);

    expect(
      await screen.findByText(
        'El servicio no está disponible temporalmente. Inténtalo nuevamente en unos minutos.',
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('Alimentación')).toBeInTheDocument();
  });
});
