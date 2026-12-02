import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchFromApi } from '@/lib/api-client';
import { goalsApi } from '@/lib/goals-api';
import type { GoalResponse, ListGoalsResponse } from '@/types/goals';

vi.mock('@/lib/api-client', () => {
  return {
    buildQueryString: (params: Record<string, string | number | boolean | undefined>) => {
      const entries = Object.entries(params).filter(([, v]) => v !== undefined);
      if (entries.length === 0) return '';
      const sp = new URLSearchParams();
      for (const [k, v] of entries) {
        sp.set(k, String(v));
      }
      return `?${sp.toString()}`;
    },
    fetchFromApi: vi.fn(),
  };
});

const SAMPLE_GOAL_RESPONSE: GoalResponse = {
  goal: {
    id: '77777777-7777-4777-8777-777777777777',
    fundId: '44444444-4444-4444-8444-444444444444',
    fundName: 'Fondo Emergencia',
    fundType: 'SAVINGS',
    fundColor: '#0EA5E9',
    fundIcon: 'PiggyBank',
    fundIsArchived: false,
    currency: 'PEN',
    name: 'Fondo de Emergencia',
    targetAmount: '6000.00',
    currentAmount: '1500.00',
    remainingAmount: '4500.00',
    exceededAmount: '0.00',
    progressPercent: '25.00',
    targetDate: '2026-12-31',
    monthlySuggestedAmount: '450.00',
    isOverdue: false,
    notes: 'Meta anual prioritaria',
    status: 'ACTIVE',
    completedAt: null,
    archivedAt: null,
    createdAt: '2026-03-01T10:00:00.000Z',
    updatedAt: '2026-03-01T10:00:00.000Z',
  },
};

describe('goalsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('expone list, getById, create y update sin método delete', () => {
    expect(typeof goalsApi.list).toBe('function');
    expect(typeof goalsApi.getById).toBe('function');
    expect(typeof goalsApi.create).toBe('function');
    expect(typeof goalsApi.update).toBe('function');
    expect('delete' in goalsApi).toBe(false);
  });

  it('consulta list con filtros opcionales de status y currency', async () => {
    const mockListResponse: ListGoalsResponse = {
      goals: [SAMPLE_GOAL_RESPONSE.goal],
      totalsByCurrency: [
        {
          currency: 'PEN',
          totalTarget: '6000.00',
          totalCurrent: '1500.00',
          totalRemaining: '4500.00',
          totalExceeded: '0.00',
          progressPercent: '25.00',
          goalCount: 1,
          activeCount: 1,
          completedCount: 0,
          archivedCount: 0,
        },
      ],
    };
    vi.mocked(fetchFromApi).mockResolvedValueOnce(mockListResponse);

    const res = await goalsApi.list({ status: 'ACTIVE', currency: 'PEN' });

    expect(fetchFromApi).toHaveBeenCalledWith('/api/v1/goals?status=ACTIVE&currency=PEN', {
      method: 'GET',
    });
    expect(res.goals).toHaveLength(1);
  });

  it('consulta getById codificando el id con encodeURIComponent', async () => {
    vi.mocked(fetchFromApi).mockResolvedValueOnce(SAMPLE_GOAL_RESPONSE);

    const res = await goalsApi.getById('goal/id with spaces');

    expect(fetchFromApi).toHaveBeenCalledWith('/api/v1/goals/goal%2Fid%20with%20spaces', {
      method: 'GET',
    });
    expect(res.goal.id).toBe(SAMPLE_GOAL_RESPONSE.goal.id);
  });

  it('envía POST /api/v1/goals en create y PATCH codificado en update', async () => {
    vi.mocked(fetchFromApi).mockResolvedValue(SAMPLE_GOAL_RESPONSE);

    await goalsApi.create({
      fundId: '44444444-4444-4444-8444-444444444444',
      name: 'Fondo de Emergencia',
      targetAmount: '6000.00',
      targetDate: '2026-12-31',
      notes: 'Meta anual prioritaria',
    });

    expect(fetchFromApi).toHaveBeenNthCalledWith(1, '/api/v1/goals', {
      method: 'POST',
      body: JSON.stringify({
        fundId: '44444444-4444-4444-8444-444444444444',
        name: 'Fondo de Emergencia',
        targetAmount: '6000.00',
        targetDate: '2026-12-31',
        notes: 'Meta anual prioritaria',
      }),
    });

    await goalsApi.update('77777777-7777-4777-8777-777777777777', {
      targetDate: null,
      notes: null,
    });

    expect(fetchFromApi).toHaveBeenNthCalledWith(
      2,
      '/api/v1/goals/77777777-7777-4777-8777-777777777777',
      {
        method: 'PATCH',
        body: JSON.stringify({ targetDate: null, notes: null }),
      },
    );
  });
});
