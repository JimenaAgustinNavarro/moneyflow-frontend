import { describe, it, expect } from 'vitest';
import {
  calculateCardBillingCycleLima,
  calculateCardUtilizationPercent,
  filterActiveExpenseCategories,
  filterCompatibleCardFunds,
  getCardDueProximityLabel,
  getDaysUntilDateLima,
  sortCardTotalsByCurrency,
  splitInstallmentAmountsBigInt,
} from '../cards-helpers';
import type { CategoryView } from '@/types/categories';
import type { FundView } from '@/types/funds';

describe('cards-helpers', () => {
  describe('splitInstallmentAmountsBigInt', () => {
    it('splits 100.00 across 3 installments equitably into 33.34, 33.33, 33.33 using BigInt', () => {
      expect(splitInstallmentAmountsBigInt('100.00', 3)).toEqual(['33.34', '33.33', '33.33']);
    });

    it('splits 100.00 across 6 installments equitably into 4x 16.67 and 2x 16.66', () => {
      expect(splitInstallmentAmountsBigInt('100.00', 6)).toEqual([
        '16.67',
        '16.67',
        '16.67',
        '16.67',
        '16.66',
        '16.66',
      ]);
    });

    it('rejects 0.20 across 60 installments when per-installment amount is below 0.01', () => {
      expect(() => splitInstallmentAmountsBigInt('0.20', 60)).toThrow(
        'El monto debe ser de al menos 0.01 por cada cuota.',
      );
    });
  });

  describe('calculateCardUtilizationPercent', () => {
    it('calculates utilization percentage in BigInt without floating-point arithmetic', () => {
      expect(calculateCardUtilizationPercent('0.00', '5000.00')).toBe(0);
      expect(calculateCardUtilizationPercent('1250.00', '5000.00')).toBe(25);
      expect(calculateCardUtilizationPercent('5000.00', '5000.00')).toBe(100);
      expect(calculateCardUtilizationPercent('100.00', '0.00')).toBe(0);
    });
  });

  describe('calculateCardBillingCycleLima & getDaysUntilDateLima', () => {
    it('computes billing cycle and nextPaymentDueDate accurately in 19:00-23:59 America/Lima window', () => {
      // 2026-04-20 22:30 Lima = 2026-04-21 03:30 UTC
      const cycle = calculateCardBillingCycleLima({
        billingCloseDay: 20,
        paymentDueDay: 5,
        referenceDateLima: '2026-04-20',
      });

      expect(cycle.currentCycle).toEqual({
        billingStart: '2026-03-21',
        billingEnd: '2026-04-20',
        paymentDueDate: '2026-05-05',
      });
      expect(cycle.nextPaymentDueDate).toBe('2026-05-05');
      expect(getDaysUntilDateLima('2026-05-05', '2026-04-20')).toBe(15);
      expect(getCardDueProximityLabel('2026-05-05', '2026-04-20')).toBe('Faltan 15 días');
    });

    it('handles paymentDueDay <= billingCloseDay across December-to-January rollover', () => {
      const cycle = calculateCardBillingCycleLima({
        billingCloseDay: 20,
        paymentDueDay: 5,
        referenceDateLima: '2026-12-10',
      });

      expect(cycle.currentCycle).toEqual({
        billingStart: '2026-11-21',
        billingEnd: '2026-12-20',
        paymentDueDate: '2027-01-05',
      });
    });
  });

  describe('sortCardTotalsByCurrency & filters', () => {
    it('sorts totalsByCurrency strictly PEN before USD without mixing currencies', () => {
      const sorted = sortCardTotalsByCurrency([
        {
          currency: 'USD',
          totalCreditLimit: '2000.00',
          totalCurrentDebt: '500.00',
          totalAvailableCredit: '1500.00',
          cardCount: 1,
        },
        {
          currency: 'PEN',
          totalCreditLimit: '5000.00',
          totalCurrentDebt: '1250.50',
          totalAvailableCredit: '3749.50',
          cardCount: 2,
        },
      ]);

      expect(sorted.map((t) => t.currency)).toEqual(['PEN', 'USD']);
    });

    it('filters active EXPENSE categories and compatible active funds by currency', () => {
      const categories: CategoryView[] = [
        {
          id: 'cat-1',
          userId: null,
          name: 'Alimentación',
          kind: 'EXPENSE',
          color: null,
          icon: null,
          isSystem: false,
          isArchived: false,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'cat-2',
          userId: null,
          name: 'Salario',
          kind: 'INCOME',
          color: null,
          icon: null,
          isSystem: false,
          isArchived: false,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'cat-3',
          userId: null,
          name: 'Antigua',
          kind: 'EXPENSE',
          color: null,
          icon: null,
          isSystem: false,
          isArchived: true,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ];

      expect(filterActiveExpenseCategories(categories).map((c) => c.id)).toEqual(['cat-1']);

      const funds: FundView[] = [
        {
          id: 'fund-pen',
          name: 'Sueldo PEN',
          type: 'BANK',
          currency: 'PEN',
          color: null,
          icon: null,
          allowNegativeBalance: false,
          isArchived: false,
          balance: '1000.00',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'fund-usd',
          name: 'Ahorro USD',
          type: 'SAVINGS',
          currency: 'USD',
          color: null,
          icon: null,
          allowNegativeBalance: false,
          isArchived: false,
          balance: '400.00',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'fund-usd-arch',
          name: 'Viejo USD',
          type: 'BANK',
          currency: 'USD',
          color: null,
          icon: null,
          allowNegativeBalance: false,
          isArchived: true,
          balance: '0.00',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ];

      expect(filterCompatibleCardFunds(funds, 'USD').map((f) => f.id)).toEqual(['fund-usd']);
    });
  });
});
