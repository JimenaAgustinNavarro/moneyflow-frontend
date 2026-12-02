import * as React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ApiError } from '@/lib/api-client';
import { fundsApi } from '@/lib/funds-api';
import { goalsApi } from '@/lib/goals-api';
import type { FundView, ListFundsResponse } from '@/types/funds';
import type { GoalView, ListGoalsResponse } from '@/types/goals';
import GoalsPage from '../page';

vi.mock('@/lib/goals-api', () => ({
  goalsApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock('@/lib/funds-api', () => ({
  fundsApi: {
    list: vi.fn(),
  },
}));

const FUND_ACTIVE_BUSY: FundView = {
  id: '44444444-4444-4444-8444-444444444444',
  name: 'Fondo Emergencia',
  type: 'SAVINGS',
  currency: 'PEN',
  color: '#0EA5E9',
  icon: 'PiggyBank',
  allowNegativeBalance: false,
  isArchived: false,
  balance: '6255.00',
  createdAt: '2026-03-01T10:00:00.000Z',
  updatedAt: '2026-03-01T10:00:00.000Z',
};

const FUND_ACTIVE_FREE: FundView = {
  id: '55555555-5555-4555-8555-555555555555',
  name: 'Reserva Viajes USD',
  type: 'BANK',
  currency: 'USD',
  color: '#10B981',
  icon: 'Landmark',
  allowNegativeBalance: false,
  isArchived: false,
  balance: '800.00',
  createdAt: '2026-03-01T10:00:00.000Z',
  updatedAt: '2026-03-01T10:00:00.000Z',
};

const GOAL_EXCEEDED_PEN: GoalView = {
  id: '77777777-7777-4777-8777-777777777771',
  fundId: FUND_ACTIVE_BUSY.id,
  fundName: 'Fondo Emergencia',
  fundType: 'SAVINGS',
  fundColor: '#0EA5E9',
  fundIcon: 'PiggyBank',
  fundIsArchived: false,
  currency: 'PEN',
  name: 'Meta Sobrepasada PEN',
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

const GOAL_COMPLETED_ARCHIVED_FUND: GoalView = {
  id: '77777777-7777-4777-8777-777777777773',
  fundId: '88888888-8888-4888-8888-888888888888',
  fundName: 'Fondo Antiguo',
  fundType: 'CASH',
  fundColor: null,
  fundIcon: null,
  fundIsArchived: true,
  currency: 'PEN',
  name: 'Meta Completada Antigua',
  targetAmount: '1000.00',
  currentAmount: '1000.00',
  remainingAmount: '0.00',
  exceededAmount: '0.00',
  progressPercent: '100.00',
  targetDate: '2025-11-30',
  monthlySuggestedAmount: null,
  isOverdue: false,
  notes: null,
  status: 'COMPLETED',
  completedAt: '2025-11-28T15:00:00.000Z',
  archivedAt: null,
  createdAt: '2025-01-01T10:00:00.000Z',
  updatedAt: '2025-11-28T15:00:00.000Z',
};

const GOAL_ARCHIVED_ACTIVE_FUND: GoalView = {
  id: '77777777-7777-4777-8777-777777777774',
  fundId: FUND_ACTIVE_FREE.id,
  fundName: FUND_ACTIVE_FREE.name,
  fundType: 'BANK',
  fundColor: '#10B981',
  fundIcon: 'Landmark',
  fundIsArchived: false,
  currency: 'USD',
  name: 'Meta Archivada Reactivable',
  targetAmount: '1500.00',
  currentAmount: '800.00',
  remainingAmount: '700.00',
  exceededAmount: '0.00',
  progressPercent: '53.33',
  targetDate: null,
  monthlySuggestedAmount: null,
  isOverdue: false,
  notes: null,
  status: 'ARCHIVED',
  completedAt: null,
  archivedAt: '2026-02-10T10:00:00.000Z',
  createdAt: '2026-01-10T10:00:00.000Z',
  updatedAt: '2026-02-10T10:00:00.000Z',
};

const DEFAULT_ACTIVE_RESPONSE: ListGoalsResponse = {
  goals: [GOAL_EXCEEDED_PEN, GOAL_OVERDUE_USD],
  totalsByCurrency: [
    {
      currency: 'USD',
      totalTarget: '2000.00',
      totalCurrent: '800.00',
      totalRemaining: '1200.00',
      totalExceeded: '0.00',
      progressPercent: '40.00',
      goalCount: 2,
      activeCount: 1,
      completedCount: 0,
      archivedCount: 1,
    },
    {
      currency: 'PEN',
      totalTarget: '5000.00',
      totalCurrent: '6255.00',
      totalRemaining: '0.00',
      totalExceeded: '1255.00',
      progressPercent: '125.10',
      goalCount: 2,
      activeCount: 1,
      completedCount: 1,
      archivedCount: 0,
    },
  ],
};

const FUNDS_LIST_RESPONSE: ListFundsResponse = {
  funds: [FUND_ACTIVE_BUSY, FUND_ACTIVE_FREE],
  totalsByCurrency: [],
};

describe('GoalsPage (/goals)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fundsApi.list).mockResolvedValue(FUNDS_LIST_RESPONSE);
    vi.mocked(goalsApi.list).mockResolvedValue(DEFAULT_ACTIVE_RESPONSE);
  });

  it('renderiza totales por moneda PEN antes que USD y tarjetas de metas con barra capped 100% y % real 125.10%', async () => {
    render(<GoalsPage />);

    const totalsGrid = await screen.findByTestId('goals-currency-totals');
    const summaryHeadings = within(totalsGrid).getAllByRole('heading');
    expect(summaryHeadings.map((el) => el.textContent)).toEqual([
      'Resumen en PEN',
      'Resumen en USD',
    ]);

    const penCard = await screen.findByTestId(`goal-card-${GOAL_EXCEEDED_PEN.id}`);
    expect(within(penCard).getByText('125.10%')).toBeInTheDocument();
    expect(within(penCard).getByText('+S/ 1,255.00')).toBeInTheDocument();

    const progressbar = within(penCard).getByRole('progressbar', {
      name: `Progreso de ${GOAL_EXCEEDED_PEN.name}`,
    });
    expect(progressbar).toHaveAttribute('aria-valuenow', '100');
  });

  it('muestra alerta de vencida solo en metas ACTIVE con isOverdue true y formatea targetDate sin desfase UTC', async () => {
    render(<GoalsPage />);

    const overdueCard = await screen.findByTestId(`goal-card-${GOAL_OVERDUE_USD.id}`);
    expect(within(overdueCard).getByText('Vencida')).toBeInTheDocument();
    expect(within(overdueCard).getByText('15/01/2026')).toBeInTheDocument();

    const okCard = screen.getByTestId(`goal-card-${GOAL_EXCEEDED_PEN.id}`);
    expect(within(okCard).queryByText('Vencida')).not.toBeInTheDocument();
    expect(within(okCard).getByText('31/12/2026')).toBeInTheDocument();
  });

  it('filtra por estado y moneda descartando respuestas obsoletas (anti-race requestIdRef)', async () => {
    let resolveSlowCompleted!: (value: ListGoalsResponse) => void;
    const slowCompletedPromise = new Promise<ListGoalsResponse>((resolve) => {
      resolveSlowCompleted = resolve;
    });

    vi.mocked(goalsApi.list).mockImplementation(async (params) => {
      if (params?.status === 'COMPLETED' && !params.currency) {
        return slowCompletedPromise;
      }
      if (params?.status === 'COMPLETED' && params.currency === 'PEN') {
        return {
          goals: [GOAL_COMPLETED_ARCHIVED_FUND],
          totalsByCurrency: [],
        };
      }
      return DEFAULT_ACTIVE_RESPONSE;
    });

    render(<GoalsPage />);
    await screen.findByText(GOAL_EXCEEDED_PEN.name);

    fireEvent.click(screen.getByRole('button', { name: 'Completadas' }));
    fireEvent.click(screen.getByRole('button', { name: 'PEN' }));

    await waitFor(() => {
      expect(screen.getByText(GOAL_COMPLETED_ARCHIVED_FUND.name)).toBeInTheDocument();
    });

    // Respuesta tardía del filtro anterior NO debe sobrescribir la vista actual
    resolveSlowCompleted({
      goals: [GOAL_OVERDUE_USD],
      totalsByCurrency: [],
    });

    await waitFor(() => {
      expect(screen.getByText(GOAL_COMPLETED_ARCHIVED_FUND.name)).toBeInTheDocument();
      expect(screen.queryByText(GOAL_OVERDUE_USD.name)).not.toBeInTheDocument();
    });
  });

  it('en el modal de creación solo ofrece fondos activos sin meta ACTIVE y crea la meta', async () => {
    const createdGoal: GoalView = {
      ...GOAL_ARCHIVED_ACTIVE_FUND,
      id: '99999999-9999-4999-8999-999999999999',
      name: 'Vacaciones 2027',
      targetAmount: '3000.00',
      status: 'ACTIVE',
      archivedAt: null,
    };
    vi.mocked(goalsApi.create).mockResolvedValueOnce({ goal: createdGoal });

    // Aunque la vista esté filtrada en COMPLETED, activeGoalFundIds debe venir de la consulta dedicada ACTIVE
    vi.mocked(goalsApi.list).mockImplementation(async (params) => {
      if (params?.status === 'ACTIVE' && !params.currency) {
        return DEFAULT_ACTIVE_RESPONSE;
      }
      return { goals: [GOAL_COMPLETED_ARCHIVED_FUND], totalsByCurrency: [] };
    });

    render(<GoalsPage />);
    await screen.findByText(GOAL_EXCEEDED_PEN.name);

    fireEvent.click(screen.getByRole('button', { name: 'Completadas' }));
    await screen.findByText(GOAL_COMPLETED_ARCHIVED_FUND.name);

    fireEvent.click(screen.getByRole('button', { name: 'Nueva meta' }));

    const dialog = await screen.findByRole('dialog');
    const fundSelect = within(dialog).getByLabelText('Fondo vinculado') as HTMLSelectElement;
    const optionValues = Array.from(fundSelect.options).map((opt) => opt.value);

    expect(optionValues).toEqual([FUND_ACTIVE_FREE.id]);
    expect(optionValues).not.toContain(FUND_ACTIVE_BUSY.id);

    fireEvent.change(within(dialog).getByLabelText('Nombre de la meta'), {
      target: { value: 'Vacaciones 2027' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Monto objetivo/), {
      target: { value: '3000' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Crear meta' }));

    await waitFor(() => {
      expect(goalsApi.create).toHaveBeenCalledWith({
        fundId: FUND_ACTIVE_FREE.id,
        name: 'Vacaciones 2027',
        targetAmount: '3000.00',
      });
    });
  });

  it('permite editar una meta enviando { targetDate: null, notes: null } y bloquea guardar sin cambios', async () => {
    vi.mocked(goalsApi.update).mockResolvedValueOnce({
      goal: {
        ...GOAL_EXCEEDED_PEN,
        targetDate: null,
        notes: null,
      },
    });

    render(<GoalsPage />);
    const penCard = await screen.findByTestId(`goal-card-${GOAL_EXCEEDED_PEN.id}`);

    fireEvent.click(within(penCard).getByRole('button', { name: 'Editar' }));
    const dialog = await screen.findByRole('dialog');

    // Intento sin cambios reales -> bloqueado, NO llama a update
    fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }));
    expect(
      await within(dialog).findByText('Modifica al menos un campo antes de guardar.'),
    ).toBeInTheDocument();
    expect(goalsApi.update).not.toHaveBeenCalled();

    // Limpiar fecha y notas explícitamente
    fireEvent.click(within(dialog).getByRole('button', { name: 'Limpiar fecha' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Limpiar notas' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => {
      expect(goalsApi.update).toHaveBeenCalledWith(GOAL_EXCEEDED_PEN.id, {
        targetDate: null,
        notes: null,
      });
    });
  });

  it('ejecuta transiciones Completar, Archivar y Reactivar vía PATCH y muestra error 409 si el fondo está ocupado o archivado', async () => {
    vi.mocked(goalsApi.list).mockImplementation(async (params) => {
      if (params?.status === 'ARCHIVED') {
        return { goals: [GOAL_ARCHIVED_ACTIVE_FUND], totalsByCurrency: [] };
      }
      if (params?.status === 'COMPLETED') {
        return { goals: [GOAL_COMPLETED_ARCHIVED_FUND], totalsByCurrency: [] };
      }
      return DEFAULT_ACTIVE_RESPONSE;
    });

    render(<GoalsPage />);

    // 1) Completar meta ACTIVE
    const penCard = await screen.findByTestId(`goal-card-${GOAL_EXCEEDED_PEN.id}`);
    vi.mocked(goalsApi.update).mockResolvedValueOnce({
      goal: { ...GOAL_EXCEEDED_PEN, status: 'COMPLETED' },
    });
    fireEvent.click(within(penCard).getByRole('button', { name: 'Completar' }));
    const completeDialog = await screen.findByRole('dialog');
    fireEvent.click(within(completeDialog).getByRole('button', { name: 'Confirmar completada' }));

    await waitFor(() => {
      expect(goalsApi.update).toHaveBeenCalledWith(GOAL_EXCEEDED_PEN.id, {
        status: 'COMPLETED',
      });
    });

    // 2) En COMPLETED con fundIsArchived: true, Reactivar no está disponible y muestra badge Fondo archivado
    fireEvent.click(screen.getByRole('button', { name: 'Completadas' }));
    const completedCard = await screen.findByTestId(
      `goal-card-${GOAL_COMPLETED_ARCHIVED_FUND.id}`,
    );
    expect(within(completedCard).getByText('Fondo archivado')).toBeInTheDocument();
    expect(within(completedCard).queryByRole('button', { name: 'Reactivar' })).not.toBeInTheDocument();

    // 3) En ARCHIVED con !fundIsArchived, Reactivar falla con 409 y muestra mensaje traducido
    fireEvent.click(screen.getByRole('button', { name: 'Archivadas' }));
    const archivedCard = await screen.findByTestId(`goal-card-${GOAL_ARCHIVED_ACTIVE_FUND.id}`);
    vi.mocked(goalsApi.update).mockRejectedValueOnce(
      new ApiError(409, 'Conflict', 'Fund already has an active savings goal'),
    );

    fireEvent.click(within(archivedCard).getByRole('button', { name: 'Reactivar' }));
    const reactivateDialog = await screen.findByRole('dialog');
    fireEvent.click(
      within(reactivateDialog).getByRole('button', { name: 'Confirmar reactivación' }),
    );

    expect(
      await within(reactivateDialog).findByText(
        'El fondo seleccionado ya tiene una meta de ahorro activa.',
      ),
    ).toBeInTheDocument();
  });
});
