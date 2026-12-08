import * as React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import HomePage from '../page';
import type { AuthStatus } from '@/components/auth/auth-provider';
import * as apiClient from '@/lib/api-client';

const replaceMock = vi.fn();
let mockAuthStatus: AuthStatus = 'unauthenticated';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: replaceMock,
    push: vi.fn(),
  }),
}));

vi.mock('@/components/auth/auth-provider', () => ({
  useAuth: () => ({
    status: mockAuthStatus,
    user: null,
    refreshUser: vi.fn(),
    setAuthenticatedUser: vi.fn(),
    logout: vi.fn(),
  }),
}));

describe('HomePage (/)', () => {
  const fetchSpy = vi.spyOn(globalThis, 'fetch');
  const getHealthSpy = vi.spyOn(apiClient, 'getHealth');

  beforeEach(() => {
    replaceMock.mockReset();
    fetchSpy.mockReset();
    getHealthSpy.mockReset();
    mockAuthStatus = 'unauthenticated';
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('redirige automáticamente a /dashboard y no renderiza la portada cuando status === "authenticated"', async () => {
    mockAuthStatus = 'authenticated';

    render(<HomePage />);

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith('/dashboard');
    });
    expect(
      screen.queryByRole('heading', { level: 1 }),
    ).not.toBeInTheDocument();
    expect(getHealthSpy).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('muestra estado de verificación sin flash de portada cuando status === "loading"', () => {
    mockAuthStatus = 'loading';

    render(<HomePage />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Comprobando estado de sesión...',
    );
    expect(
      screen.queryByRole('heading', { level: 1 }),
    ).not.toBeInTheDocument();
    expect(replaceMock).not.toHaveBeenCalled();
    expect(getHealthSpy).not.toHaveBeenCalled();
  });

  it('renderiza la portada pública con CTAs a /login y /register cuando status === "unauthenticated"', () => {
    mockAuthStatus = 'unauthenticated';

    render(<HomePage />);

    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();

    const loginLinks = screen.getAllByRole('link', {
      name: /Iniciar sesión|Ya tengo una cuenta/i,
    });
    const registerLinks = screen.getAllByRole('link', {
      name: /Registrarse|Crear cuenta gratis/i,
    });

    expect(loginLinks.length).toBeGreaterThanOrEqual(2);
    expect(registerLinks.length).toBeGreaterThanOrEqual(2);
    for (const link of loginLinks) {
      expect(link).toHaveAttribute('href', '/login');
    }
    for (const link of registerLinks) {
      expect(link).toHaveAttribute('href', '/register');
    }
    expect(replaceMock).not.toHaveBeenCalled();
  });

  it('muestra los 4 pilares de MoneyFlow, terminología de fondos virtuales y preview estático en PEN y USD sin llamar a /api/v1/health', () => {
    mockAuthStatus = 'unauthenticated';

    render(<HomePage />);

    expect(screen.getByText('Vista previa')).toBeInTheDocument();
    expect(screen.getByText(/S\/\s*4,850\.00/)).toBeInTheDocument();
    expect(screen.getByText(/\$\s*1,200\.00/)).toBeInTheDocument();

    expect(screen.getAllByText(/fondos virtuales/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/saldos calculados/i).length).toBeGreaterThanOrEqual(1);

    expect(screen.getByText('Fondos virtuales y ledger exacto')).toBeInTheDocument();
    expect(screen.getByText('Tarjetas sin doble conteo')).toBeInTheDocument();
    expect(screen.getByText('Obligaciones recurrentes')).toBeInTheDocument();
    expect(screen.getByText('Presupuestos y metas')).toBeInTheDocument();

    expect(getHealthSpy).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('no contiene textos técnicos de Fase 0 (API Gateway, Core Service, PostgreSQL, Último Latido)', () => {
    mockAuthStatus = 'unauthenticated';

    render(<HomePage />);

    expect(screen.queryByText(/Estado del Backend/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/API Gateway/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Core Service/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/PostgreSQL/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Último Latido/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Demostración de Tokens/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/MF-004/i)).not.toBeInTheDocument();
  });
});
