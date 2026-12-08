'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CreditCard,
  Layers,
  Target,
  Wallet,
} from 'lucide-react';
import { GuestOnlyRoute } from '@/components/auth/route-guards';
import { ThemeToggle } from '@/components/theme-toggle';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { formatMoney } from '@/lib/formatters';

interface PillarItem {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PILLARS: PillarItem[] = [
  {
    title: 'Fondos virtuales y ledger exacto',
    description:
      'Separa tu dinero en fondos virtuales con saldos calculados a partir de cada registro, sin ediciones manuales ni redondeos imprecisos.',
    icon: Layers,
  },
  {
    title: 'Tarjetas sin doble conteo',
    description:
      'Controla consumos con tarjeta de crédito y pagos de facturación manteniendo tu flujo mensual limpio y sin gastos duplicados.',
    icon: CreditCard,
  },
  {
    title: 'Obligaciones recurrentes',
    description:
      'Programa servicios, suscripciones y compromisos periódicos con control de vencimientos y registro directo en tus fondos.',
    icon: CalendarClock,
  },
  {
    title: 'Presupuestos y metas',
    description:
      'Define límites mensuales por categoría y metas de ahorro con seguimiento real respaldado por tus movimientos.',
    icon: Target,
  },
];

export default function HomePage(): React.JSX.Element {
  return (
    <GuestOnlyRoute>
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        {/* Header público */}
        <header className="sticky top-0 z-10 border-b border-border/80 bg-background/95 backdrop-blur">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
                <Wallet className="h-5 w-5 text-accent" />
              </div>
              <div>
                <span className="block text-base font-bold tracking-tight text-foreground">
                  MoneyFlow
                </span>
                <span className="hidden text-[11px] text-muted-foreground sm:block">
                  Finanzas personales con precisión
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-2 sm:gap-3">
              <nav aria-label="Acceso de cuenta" className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Iniciar sesión
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Registrarse
                </Link>
              </nav>
              <ThemeToggle />
            </div>
          </div>
        </header>

        {/* Contenido principal */}
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-12 px-4 py-8 sm:px-6 sm:py-12">
          {/* Hero + Vista previa estática PEN/USD */}
          <section className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="space-y-5 lg:col-span-7">
              <Badge variant="secondary" className="border-accent/30 bg-accent/10 text-foreground">
                Control financiero en soles y dólares
              </Badge>

              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                Organiza tu dinero en{' '}
                <span className="text-accent">fondos virtuales</span> con{' '}
                saldos calculados al centavo
              </h1>

              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Registra ingresos, gastos, tarjetas de crédito y obligaciones en
                un solo lugar. Cada movimiento alimenta tus saldos calculados con
                precisión exacta, bajo tu control total y sin depender de
                sincronización bancaria externa.
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
                <Link
                  href="/register"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground shadow transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Crear cuenta gratis
                  <ArrowRight className="h-4 w-4 text-accent" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex h-11 items-center justify-center rounded-md border border-input bg-background px-5 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Ya tengo una cuenta
                </Link>
              </div>
            </div>

            {/* Preview visual estático PEN/USD */}
            <div className="lg:col-span-5">
              <Card className="border-border/90 bg-card shadow-md">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-border/70 pb-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Resumen de fondos
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Saldos calculados en PEN y USD
                    </p>
                  </div>
                  <Badge variant="outline" className="text-[11px] font-medium">
                    Vista previa
                  </Badge>
                </CardHeader>

                <CardContent className="space-y-4 pt-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-border bg-secondary/40 p-3.5">
                      <span className="text-xs text-muted-foreground">
                        Fondo Diario (PEN)
                      </span>
                      <p className="mt-1 text-lg font-bold tracking-tight text-foreground">
                        {formatMoney('4850.00', 'PEN')}
                      </p>
                    </div>

                    <div className="rounded-lg border border-border bg-secondary/40 p-3.5">
                      <span className="text-xs text-muted-foreground">
                        Fondo Reserva (USD)
                      </span>
                      <p className="mt-1 text-lg font-bold tracking-tight text-foreground">
                        {formatMoney('1200.00', 'USD')}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 rounded-lg border border-border/80 bg-background/60 p-3">
                    <p className="text-xs font-medium text-muted-foreground">
                      Movimientos recientes
                    </p>
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 text-foreground">
                        <ArrowUpRight className="h-4 w-4 text-income" />
                        Ingreso mensual
                      </span>
                      <span className="font-semibold text-income">
                        {formatMoney('3250.00', 'PEN')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 text-foreground">
                        <ArrowDownRight className="h-4 w-4 text-expense" />
                        Pago de servicios
                      </span>
                      <span className="font-semibold text-expense">
                        {formatMoney('-420.50', 'PEN')}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </section>

          {/* 4 Pilares reales de MoneyFlow */}
          <section aria-labelledby="pillars-heading" className="space-y-5">
            <div className="space-y-1">
              <h2
                id="pillars-heading"
                className="text-xl font-bold tracking-tight text-foreground sm:text-2xl"
              >
                Diseñado para tu claridad financiera diaria
              </h2>
              <p className="text-sm text-muted-foreground">
                Cuatro pilares pensados para reflejar tu realidad sin hojas de
                cálculo manuales.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <Card
                    key={pillar.title}
                    className="border-border/90 bg-card transition-colors hover:border-accent/50"
                  >
                    <CardContent className="space-y-3 p-5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary dark:bg-accent/15 dark:text-accent">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="text-base font-semibold text-foreground">
                        {pillar.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                        {pillar.description}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>
        </main>

        {/* Footer limpio */}
        <footer className="border-t border-border/80 py-5">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
            <span>MoneyFlow &copy; 2026 &mdash; Gestión de finanzas personales</span>
            <span>Registro preciso en PEN y USD</span>
          </div>
        </footer>
      </div>
    </GuestOnlyRoute>
  );
}
