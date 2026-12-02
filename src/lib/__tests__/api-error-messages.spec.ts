import { describe, it, expect } from 'vitest';
import { ApiError } from '../api-client';
import { getApiErrorMessage } from '../api-error-messages';

describe('getApiErrorMessage', () => {
  it('mapea NetworkError (statusCode 0) a mensaje claro de conectividad', () => {
    const err = new ApiError(0, 'NetworkError', 'Failed to fetch');
    expect(getApiErrorMessage(err)).toContain('No se pudo conectar con el servidor');
  });

  it('mapea 401, 403 (incluyendo EMAIL_NOT_VERIFIED), 404, 429 y 5xx en español', () => {
    expect(getApiErrorMessage(new ApiError(401, 'Unauthorized', 'Invalid token'))).toContain(
      'sesión ha expirado',
    );
    expect(
      getApiErrorMessage(
        new ApiError(403, 'Forbidden', 'Verify email', undefined, undefined, 'EMAIL_NOT_VERIFIED'),
      ),
    ).toContain('verificar tu correo');
    expect(getApiErrorMessage(new ApiError(403, 'Forbidden', 'Forbidden'))).toContain(
      'No tienes permisos',
    );
    expect(getApiErrorMessage(new ApiError(404, 'Not Found', 'Not found'))).toContain(
      'no fue encontrado',
    );
    expect(getApiErrorMessage(new ApiError(429, 'Too Many Requests', 'Rate limit'))).toContain(
      'demasiadas solicitudes',
    );
    expect(getApiErrorMessage(new ApiError(503, 'Service Unavailable', 'Down'))).toContain(
      'no está disponible temporalmente',
    );
  });

  it('preserva mensajes seguros de negocio en 400 y 409', () => {
    const conflict = new ApiError(409, 'Conflict', 'Ya existe un fondo con ese nombre');
    expect(getApiErrorMessage(conflict)).toBe('Ya existe un fondo con ese nombre');

    const badReq = new ApiError(400, 'Bad Request', 'La suma de splits no coincide con el monto');
    expect(getApiErrorMessage(badReq)).toBe('La suma de splits no coincide con el monto');
  });

  it('oculta stacktraces en 400/409 y usa fallback ante errores no-ApiError', () => {
    const leaky = new ApiError(400, 'Bad Request', 'Error: boom\n    at Object.<anonymous> (app.ts:1:1)');
    expect(getApiErrorMessage(leaky)).toContain('Los datos enviados no son válidos');

    expect(getApiErrorMessage(new Error('raw'), 'Fallback custom')).toBe('Fallback custom');
  });

  it('traduce errores de dominio de MF-023 (recurrentes) al español sin romper el resto', () => {
    expect(
      getApiErrorMessage(new ApiError(409, 'Conflict', 'Cannot pay occurrence of an archived recurring rule')),
    ).toBe('No puedes registrar el pago de una regla recurrente archivada.');

    expect(
      getApiErrorMessage(
        new ApiError(409, 'Conflict', 'Insufficient balance in fund'),
        undefined,
        { domain: 'recurring' },
      ),
    ).toBe('El fondo seleccionado no tiene saldo suficiente para esta operación.');
    expect(
      getApiErrorMessage(new ApiError(409, 'Conflict', 'Insufficient balance in fund')),
    ).toBe('Insufficient balance in fund');

    expect(
      getApiErrorMessage(
        new ApiError(409, 'Conflict', 'Idempotency key already used with different request parameters'),
      ),
    ).toContain('entró en conflicto con otra solicitud previa distinta');

    expect(
      getApiErrorMessage(new ApiError(409, 'Conflict', 'Cannot skip occurrence with status PAID')),
    ).toBe('Solo se pueden omitir ocurrencias en estado pendiente.');

    expect(
      getApiErrorMessage(
        new ApiError(400, 'Bad Request', 'Fund currency (USD) must match occurrence currency (PEN)'),
      ),
    ).toBe('La moneda del fondo seleccionado debe coincidir con la moneda de la ocurrencia.');
  });

  it('translates all MF-025 and MF-026 card domain errors to Spanish', () => {
    expect(
      getApiErrorMessage(
        new ApiError(409, 'Conflict', 'An active credit card with this name already exists'),
      ),
    ).toBe('Ya existe una tarjeta de crédito activa con este nombre.');

    expect(
      getApiErrorMessage(new ApiError(409, 'Conflict', 'Cannot archive a credit card with an outstanding debt')),
    ).toBe('No puedes archivar una tarjeta de crédito que aún tiene deuda pendiente.');

    expect(
      getApiErrorMessage(new ApiError(409, 'Conflict', 'Purchase amount exceeds available credit')),
    ).toBe('El monto de la compra supera el crédito disponible de la tarjeta.');

    expect(
      getApiErrorMessage(new ApiError(409, 'Conflict', 'Payment amount exceeds current credit card debt')),
    ).toBe('El monto del pago supera la deuda actual de la tarjeta.');

    expect(
      getApiErrorMessage(
        new ApiError(409, 'Conflict', 'Insufficient balance in fund'),
        undefined,
        { domain: 'cards' },
      ),
    ).toBe('El fondo seleccionado no tiene saldo suficiente para esta operación.');

    expect(
      getApiErrorMessage(new ApiError(400, 'Bad Request', 'Fund currency must match credit card currency')),
    ).toBe('La moneda del fondo debe coincidir con la moneda de la tarjeta.');

    expect(
      getApiErrorMessage(new ApiError(400, 'Bad Request', 'Amount must be at least 0.01 per installment')),
    ).toBe('El monto debe ser de al menos 0.01 por cada cuota.');

    expect(
      getApiErrorMessage(
        new ApiError(
          409,
          'Conflict',
          'Cannot void card purchase because remaining card debt is lower than purchase amount',
        ),
      ),
    ).toContain('deuda actual de la tarjeta es menor al monto de la compra');

    expect(
      getApiErrorMessage(
        new ApiError(409, 'Conflict', 'Credit card purchases cannot be refunded in v1; void the purchase instead'),
      ),
    ).toBe('Las compras con tarjeta de crédito no admiten reembolso en v1; anula la compra en su lugar.');
  });

  it('traduce errores 400, 404 y 409 del dominio budgets al español', () => {
    expect(
      getApiErrorMessage(
        new ApiError(400, 'Bad Request', 'Budgets can only be assigned to EXPENSE categories'),
        undefined,
        { domain: 'budgets' },
      ),
    ).toBe('Solo puedes asignar presupuestos a categorías de tipo Gasto.');

    expect(
      getApiErrorMessage(
        new ApiError(409, 'Conflict', 'Cannot create budget for an archived category'),
        undefined,
        { domain: 'budgets' },
      ),
    ).toBe('No puedes crear un presupuesto para una categoría archivada.');

    expect(
      getApiErrorMessage(
        new ApiError(
          409,
          'Conflict',
          'A budget already exists for this category, currency, and yearMonth',
        ),
        undefined,
        { domain: 'budgets' },
      ),
    ).toBe('Ya existe un presupuesto para esta categoría, moneda y mes.');

    expect(
      getApiErrorMessage(new ApiError(404, 'Not Found', 'Budget not found'), undefined, {
        domain: 'budgets',
      }),
    ).toBe('El presupuesto solicitado no existe o ya fue eliminado.');

    expect(
      getApiErrorMessage(new ApiError(404, 'Not Found', 'Category not found'), undefined, {
        domain: 'budgets',
      }),
    ).toBe('La categoría seleccionada no existe o no está disponible.');

    // Sin domain: 'budgets', un 404 conserva el fallback genérico existente
    expect(getApiErrorMessage(new ApiError(404, 'Not Found', 'Budget not found'))).toBe(
      'El recurso solicitado no fue encontrado o ya no está disponible.',
    );
  });

  it('traduce mensajes literales 400, 404 (solo domain: goals) y 409 de metas de ahorro y FundsService.archive', () => {
    expect(
      getApiErrorMessage(
        new ApiError(400, 'Bad Request', 'At least one field must be provided to update a savings goal'),
        undefined,
        { domain: 'goals' },
      ),
    ).toBe('Debes modificar al menos un campo para actualizar la meta de ahorro.');

    expect(
      getApiErrorMessage(
        new ApiError(409, 'Conflict', 'Fund already has an active savings goal'),
        undefined,
        { domain: 'goals' },
      ),
    ).toBe('El fondo seleccionado ya tiene una meta de ahorro activa.');

    expect(
      getApiErrorMessage(
        new ApiError(409, 'Conflict', 'Cannot reactivate a savings goal linked to an archived fund'),
        undefined,
        { domain: 'goals' },
      ),
    ).toBe('No puedes reactivar una meta de ahorro vinculada a un fondo archivado.');

    expect(
      getApiErrorMessage(new ApiError(404, 'Not Found', 'Savings goal not found'), undefined, {
        domain: 'goals',
      }),
    ).toBe('La meta de ahorro solicitada no existe o no está disponible.');

    expect(getApiErrorMessage(new ApiError(404, 'Not Found', 'Savings goal not found'))).toBe(
      'El recurso solicitado no fue encontrado o ya no está disponible.',
    );

    // 409 de FundsService.archive funciona globalmente sin requerir domain
    expect(
      getApiErrorMessage(
        new ApiError(
          409,
          'Conflict',
          'Cannot archive a fund with an active savings goal. Complete or archive the active goal first.',
        ),
      ),
    ).toBe(
      'No puedes archivar un fondo que tiene una meta de ahorro activa. Completa o archiva la meta primero.',
    );
  });
});
