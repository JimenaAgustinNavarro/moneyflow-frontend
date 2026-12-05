import * as React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ApiError } from '@/lib/api-client';
import { goalsApi } from '@/lib/goals-api';
import type { GoalView, ListGoalsResponse } from '@/types/goals';
import { SavingsGoalsWidget } from '../savings-goals-widget';

vi.mock('@/lib/goals-api', () => ({
  goalsApi: {
    list: vi.fn(),
  },
}));

const GOAL_EXCEEDED_PEN: GoalView = {
  id: '77777777-7777-4777-8777-777777777771',
  fundId: '44444444-4444-4444-8444-444444444444',
  fundName: 'Fondo Emergencia',
  fundType: 'SAVINGS',
  fundColor: '#0EA5E9',
  fundIcon: 'PiggyBank',
  fundIsArchived: false,
  currency: 'PEN',
  name: 'Fondo de Emergencia',
  targetAmount: '5000.00',
  currentAmount: '6255.00',
  remainingAmount: '0.00',
  exceededAmount: '1255.00',
  progressPercent: '125.10',
  targetDate: '2026-12-31',
  monthlySuggestedAmount: '0.00',
  isOverdue: false,
  notes: 'Meta anual prioritaria',
  status: 'ACTIVE',
  completedAt: null,
  archivedAt: null,
  createdAt: '2026-03-01T10:00:00.000Z',
  updatedAt: '2026-03-01T10:00:00.000Z',
};

const GOAL_OVERDUE_USD: GoalView = {
  id: '77777777-7777-4777-8777-777777777772',
  fundId: '66666666-6666-4666-8666-666666666666',
  fundName: 'Cuenta Dólares',
  fundType: 'BANK',
  fundColor: '#6366F1',
  fundIcon: 'Landmark',
  fundIsArchived: false,
  currency: 'USD',
  name: 'Laptop Trabajo',
  targetAmount: '2000.00',
  currentAmount: '800.00',
  remainingAmount: '1200.00',
  exceededAmount: '0.00',
  progressPercent: '40.00',
  targetDate: '2026-01-15',
  monthlySuggestedAmount: null,
  isOverdue: true,
  notes: null,
  status: 'ACTIVE',
  completedAt: null,
  archivedAt: null,
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-16T10:00:00.000Z',
};

const POPULATED_RESPONSE: ListGoalsResponse = {
  goals: [GOAL_EXCEEDED_PEN, GOAL_OVERDUE_USD],
  totalsByCurrency: [
    {
      currency: 'USD',
      totalTarget: '2000.00',
      totalCurrent: '800.00',
      totalRemaining: '1200.00',
      totalExceeded: '0.00',
      progressPercent: '40.00',
      goalCount: 1,
      activeCount: 1,
      completedCount: 0,
      archivedCount: 0,
    },
    {
      currency: 'PEN',
      totalTarget: '5000.00',
      totalCurrent: '6255.00',
      totalRemaining: '0.00',
      totalExceeded: '1255.00',
      progressPercent: '125.10',
      goalCount: 1,
      activeCount: 1,
      completedCount: 0,
      archivedCount: 0,
    },
  ],
};

describe('SavingsGoalsWidget', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('consulta { status: ACTIVE }, renderiza resumen PEN antes que USD, prioriza metas vencidas, cappea barra al 100% y formatea targetDate sin desfase UTC', async () => {
    vi.mocked(goalsApi.list).mockResolvedValueOnce(POPULATED_RESPONSE);

    render(<SavingsGoalsWidget />);

    await waitFor(() => {
      expect(goalsApi.list).toHaveBeenCalledWith({ status: 'ACTIVE' });
    });

    const totalsBox = await screen.findByTestId('savings-goals-widget-totals');
    const totalsText = totalsBox.textContent ?? '';
    expect(totalsText.indexOf('PEN:')).toBeLessThan(totalsText.indexOf('USD:'));

    expect(screen.getByText('Vencida')).toBeInTheDocument();
    expect(screen.getByText('15/01/2026')).toBeInTheDocument();
    expect(screen.getByText('31/12/2026')).toBeInTheDocument();

    // Prioriza meta vencida ("Laptop Trabajo") antes que "Fondo de Emergencia"
    const widget = screen.getByTestId('savings-goals-widget');
    const widgetText = widget.textContent ?? '';
    expect(widgetText.indexOf('Laptop Trabajo')).toBeLessThan(
      widgetText.indexOf('Fondo de Emergencia'),
    );

    const exceededBar = screen.getByRole('progressbar', {
      name: 'Progreso de Fondo de Emergencia',
    });
    expect(exceededBar).toHaveAttribute('aria-valuenow', '100');
    expect(within(widget).getByText(/·\s*125\.10%/)).toBeInTheDocument();
  });

  it('muestra estado vacío con enlace directo a /goals cuando no hay metas activas', async () => {
    vi.mocked(goalsApi.list).mockResolvedValueOnce({
      goals: [],
      totalsByCurrency: [],
    });

    render(<SavingsGoalsWidget />);

    expect(
      await screen.findByText('No tienes metas de ahorro activas en este momento.'),
    ).toBeInTheDocument();

    const createLink = screen.getByRole('link', { name: /Crear meta de ahorro/i });
    expect(createLink).toHaveAttribute('href', '/goals');
  });

  it('muestra error aislado en español y permite reintentar exitosamente', async () => {
    vi.mocked(goalsApi.list)
      .mockRejectedValueOnce(new ApiError(500, 'Internal Server Error', 'Fallo temporal'))
      .mockResolvedValueOnce(POPULATED_RESPONSE);

    render(<SavingsGoalsWidget />);

    expect(
      await screen.findByText(
        'El servicio no está disponible temporalmente. Inténtalo nuevamente en unos minutos.',
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('Fondo de Emergencia')).toBeInTheDocument();
    expect(goalsApi.list).toHaveBeenCalledTimes(2);
  });
});
