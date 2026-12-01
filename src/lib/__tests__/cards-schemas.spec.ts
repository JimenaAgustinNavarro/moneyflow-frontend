import { describe, it, expect } from 'vitest';
import {
  buildCreateCardPayload,
  buildUpdateCardPayload,
  createCardSchema,
  createRecordCardPaymentSchema,
  createRecordCardPurchaseSchema,
  createUpdateCardSchema,
} from '../cards-schemas';

describe('cards-schemas', () => {
  it('validates createCardSchema rejecting invalid lastFour, out-of-range cycle days and non-positive creditLimit', () => {
    const invalid = createCardSchema.safeParse({
      name: 'Visa Oro',
      currency: 'PEN',
      creditLimit: '0.00',
      billingCloseDay: '29',
      paymentDueDay: '0',
      issuer: 'BCP',
      lastFour: '12a4',
    });

    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      const paths = invalid.error.issues.map((issue) => issue.path[0]);
      expect(paths).toContain('creditLimit');
      expect(paths).toContain('billingCloseDay');
      expect(paths).toContain('paymentDueDay');
      expect(paths).toContain('lastFour');
    }

    const payload = buildCreateCardPayload({
      name: '  Visa Oro  ',
      currency: 'PEN',
      creditLimit: '5000',
      billingCloseDay: '20',
      paymentDueDay: '5',
      issuer: '  ',
      lastFour: '',
    });

    expect(payload).toEqual({
      name: 'Visa Oro',
      currency: 'PEN',
      creditLimit: '5000.00',
      billingCloseDay: 20,
      paymentDueDay: 5,
    });
  });

  it('rejects updateCardSchema when new creditLimit is lower than currentDebt and serializes emptied optionals as null', () => {
    const schema = createUpdateCardSchema('1500.00');
    const invalid = schema.safeParse({
      name: 'Visa Oro',
      creditLimit: '1200.00',
      billingCloseDay: '20',
      paymentDueDay: '5',
      issuer: '',
      lastFour: '',
    });

    expect(invalid.success).toBe(false);

    const patch = buildUpdateCardPayload(
      {
        name: 'Visa Oro',
        creditLimit: '5000.00',
        billingCloseDay: 20,
        paymentDueDay: 5,
        issuer: 'BCP',
        lastFour: '4242',
      },
      {
        name: 'Visa Oro',
        creditLimit: '5000.00',
        billingCloseDay: '20',
        paymentDueDay: '5',
        issuer: '',
        lastFour: '',
      },
    );

    expect(patch).toEqual({
      issuer: null,
      lastFour: null,
    });
  });

  it('validates recordCardPurchaseSchema rejecting Gregorian invalid date 2026-02-31 and amount exceeding availableCredit', () => {
    const schema = createRecordCardPurchaseSchema('200.00');
    const invalid = schema.safeParse({
      amount: '250.00',
      categoryId: '22222222-2222-4222-8222-222222222222',
      description: 'Compra test',
      installments: '3',
      occurredOn: '2026-02-31',
      notes: '',
    });

    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      const paths = invalid.error.issues.map((issue) => issue.path[0]);
      expect(paths).toContain('amount');
      expect(paths).toContain('occurredOn');
    }
  });

  it('validates recordCardPaymentSchema rejecting overpayment above currentDebt', () => {
    const schema = createRecordCardPaymentSchema('150.00');
    const invalid = schema.safeParse({
      fundId: '33333333-3333-4333-8333-333333333333',
      amount: '180.00',
      occurredOn: '2026-04-20',
      description: '',
      notes: '',
    });

    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      expect(invalid.error.issues[0]?.message).toBe(
        'El monto del pago supera la deuda actual de la tarjeta.',
      );
    }
  });
});
