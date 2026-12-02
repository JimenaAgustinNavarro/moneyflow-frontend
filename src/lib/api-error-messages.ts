import { ApiError } from '@/lib/api-client';

const DEFAULT_FALLBACK_MESSAGE = 'Ocurrió un error inesperado. Inténtalo nuevamente.';

const EXACT_DOMAIN_ERROR_MESSAGES: Record<string, string> = {
  'Cannot use an archived category': 'No puedes usar una categoría archivada.',
  'Cannot use an archived default fund': 'No puedes usar un fondo sugerido archivado.',
  'Cannot update an archived recurring rule': 'No puedes editar una regla recurrente archivada.',
  'Cannot pause an archived recurring rule': 'No puedes pausar una regla recurrente archivada.',
  'Cannot resume an archived recurring rule': 'No puedes reanudar una regla recurrente archivada.',
  'Recurring rule is already archived': 'La regla recurrente ya se encuentra archivada.',
  'Cannot pay occurrence of an archived recurring rule':
    'No puedes registrar el pago de una regla recurrente archivada.',
  'Cannot pay occurrence using an archived fund':
    'No puedes usar un fondo archivado para registrar el pago.',
  'Idempotency key already used by a voided transaction':
    'Esta clave de operación ya fue utilizada por un movimiento anulado. Intenta nuevamente.',
  'Idempotency key already used with different request parameters':
    'Esta operación entró en conflicto con otra solicitud previa distinta. Reintenta con los datos actualizados.',
  'Idempotency-Key header is required':
    'Falta la clave de idempotencia requerida para procesar la operación.',
  'Cannot skip occurrence of an archived recurring rule':
    'No puedes omitir una ocurrencia de una regla recurrente archivada.',
  'Cannot unskip occurrence of an archived recurring rule':
    'No puedes restaurar una ocurrencia de una regla recurrente archivada.',
  'endDate must be greater than or equal to startDate':
    'La fecha de fin debe ser igual o posterior a la fecha de inicio.',
  'fromDate must be less than or equal to toDate':
    'La fecha inicial debe ser menor o igual a la fecha final.',
  'At least one updatable field must be provided':
    'Debes modificar al menos un campo para actualizar el registro.',
  'kind must be INCOME or EXPENSE': 'El tipo debe ser Ingreso o Gasto.',
  'currency must be PEN or USD': 'La moneda debe ser PEN o USD.',
  'frequency must be WEEKLY, BIWEEKLY, MONTHLY or YEARLY':
    'La frecuencia debe ser Semanal, Quincenal, Mensual o Anual.',
  'status must be PENDING, PAID or SKIPPED':
    'El estado de la ocurrencia debe ser Pendiente, Pagada u Omitida.',
  // MF-025 / MF-026: Tarjetas de crédito, operaciones, cuotas y Ledger
  'An active credit card with this name already exists':
    'Ya existe una tarjeta de crédito activa con este nombre.',
  'Cannot update an archived credit card':
    'No puedes editar una tarjeta de crédito archivada.',
  'New credit limit cannot be less than the current debt':
    'La nueva línea de crédito no puede ser menor a la deuda actual.',
  'Credit card is already archived':
    'La tarjeta de crédito ya se encuentra archivada.',
  'Cannot archive a credit card with an outstanding debt':
    'No puedes archivar una tarjeta de crédito que aún tiene deuda pendiente.',
  'Cannot record purchase on an archived credit card':
    'No puedes registrar una compra en una tarjeta archivada.',
  'Card purchase category must be of kind EXPENSE':
    'La categoría de una compra con tarjeta debe ser de tipo Gasto.',
  'Purchase amount exceeds available credit':
    'El monto de la compra supera el crédito disponible de la tarjeta.',
  'Amount must be at least 0.01 per installment':
    'El monto debe ser de al menos 0.01 por cada cuota.',
  'Cannot record payment on an archived credit card':
    'No puedes registrar un pago en una tarjeta archivada.',
  'Cannot record payment from an archived fund':
    'No puedes pagar la tarjeta desde un fondo archivado.',
  'Fund currency must match credit card currency':
    'La moneda del fondo debe coincidir con la moneda de la tarjeta.',
  'Payment amount exceeds current credit card debt':
    'El monto del pago supera la deuda actual de la tarjeta.',
  'kind must be PURCHASE or PAYMENT':
    'El tipo de operación debe ser Compra o Pago.',
  'status must be POSTED or VOIDED':
    'El estado de la operación debe ser Vigente o Anulada.',
  'status must be SCHEDULED or VOIDED':
    'El estado de la cuota debe ser Programada o Anulada.',
  'fromDueDate must be less than or equal to toDueDate':
    'La fecha de vencimiento inicial debe ser menor o igual a la fecha final.',
  'lastFour must be exactly 4 digits (0-9)':
    'Los últimos 4 dígitos deben contener exactamente 4 números.',
  'Cannot void transaction affecting an archived credit card':
    'No puedes anular un movimiento asociado a una tarjeta de crédito archivada.',
  'Cannot void card purchase because remaining card debt is lower than purchase amount':
    'No puedes anular esta compra porque la deuda actual de la tarjeta es menor al monto de la compra (ya fue pagada parcial o totalmente).',
  'Cannot void card payment because restored debt would exceed card credit limit':
    'No puedes anular este pago porque al restaurar la deuda se superaría la línea de crédito de la tarjeta.',
  'Credit card purchases cannot be refunded in v1; void the purchase instead':
    'Las compras con tarjeta de crédito no admiten reembolso en v1; anula la compra en su lugar.',
  // MF-028 / MF-029: Presupuestos mensuales
  'Budgets can only be assigned to EXPENSE categories':
    'Solo puedes asignar presupuestos a categorías de tipo Gasto.',
  'Cannot create budget for an archived category':
    'No puedes crear un presupuesto para una categoría archivada.',
  'A budget already exists for this category, currency, and yearMonth':
    'Ya existe un presupuesto para esta categoría, moneda y mes.',
  'At least one of amount or alertThresholdPercent must be provided':
    'Debes modificar el monto o el umbral de alerta para actualizar el presupuesto.',
  'yearMonth must be in YYYY-MM format':
    'El mes seleccionado debe tener el formato YYYY-MM.',
  'targetYearMonth must be in YYYY-MM format':
    'El mes destino debe tener el formato YYYY-MM.',
  'Category not found': 'La categoría seleccionada no existe o no está disponible.',
  'Budget not found': 'El presupuesto solicitado no existe o ya fue eliminado.',
  // MF-030 / MF-031: Metas de ahorro y bloqueo de archivado de fondos
  'status must be ACTIVE, COMPLETED, or ARCHIVED':
    'El estado de la meta debe ser Activa, Completada o Archivada.',
  'fundId must be a valid UUID': 'El fondo seleccionado no es válido.',
  'Validation failed (uuid v4 is expected)': 'El identificador de la meta no es válido.',
  'name must be between 1 and 100 characters':
    'El nombre de la meta debe tener entre 1 y 100 caracteres.',
  'targetAmount must be a positive decimal string with up to 2 decimal places':
    'El monto objetivo debe ser un decimal positivo con hasta 2 decimales.',
  'targetAmount must be greater than 0 and within DECIMAL(14,2) range':
    'El monto objetivo debe ser mayor a 0 y no superar 999999999999.99.',
  'targetDate must be a valid Gregorian calendar date (YYYY-MM-DD)':
    'La fecha objetivo debe ser una fecha calendario válida (YYYY-MM-DD).',
  'notes must not exceed 500 characters': 'Las notas no pueden superar los 500 caracteres.',
  'At least one field must be provided to update a savings goal':
    'Debes modificar al menos un campo para actualizar la meta de ahorro.',
  'Savings goal not found': 'La meta de ahorro solicitada no existe o no está disponible.',
  'Fund not found': 'El fondo seleccionado no existe o no está disponible.',
  'Cannot create a savings goal on an archived fund':
    'No puedes crear una meta de ahorro en un fondo archivado.',
  'Fund already has an active savings goal':
    'El fondo seleccionado ya tiene una meta de ahorro activa.',
  'Cannot reactivate a savings goal linked to an archived fund':
    'No puedes reactivar una meta de ahorro vinculada a un fondo archivado.',
  'Cannot archive a fund with an active savings goal. Complete or archive the active goal first.':
    'No puedes archivar un fondo que tiene una meta de ahorro activa. Completa o archiva la meta primero.',
};

const PATTERN_DOMAIN_ERROR_MESSAGES: readonly { pattern: RegExp; message: string }[] = [
  {
    pattern: /^Category kind must be (INCOME|EXPENSE)$/,
    message: 'La categoría seleccionada no corresponde al tipo de regla (Ingreso o Gasto).',
  },
  {
    pattern: /^Default fund currency must be (PEN|USD)$/,
    message: 'La moneda del fondo sugerido debe coincidir con la moneda de la regla.',
  },
  {
    pattern: /^Fund currency \([^)]+\) must match occurrence currency \([^)]+\)$/,
    message: 'La moneda del fondo seleccionado debe coincidir con la moneda de la ocurrencia.',
  },
  {
    pattern: /^Cannot pay occurrence with status (PENDING|PAID|SKIPPED)$/,
    message: 'Esta ocurrencia ya fue procesada o no está pendiente de pago.',
  },
  {
    pattern: /^Cannot skip occurrence with status (PENDING|PAID|SKIPPED)$/,
    message: 'Solo se pueden omitir ocurrencias en estado pendiente.',
  },
  {
    pattern: /^Cannot unskip occurrence with status (PENDING|PAID|SKIPPED)$/,
    message: 'Solo se pueden restaurar ocurrencias en estado omitido.',
  },
  {
    pattern: /^Idempotency-Key must be between 1 and \d+ characters$/,
    message: 'La clave de idempotencia tiene un formato o longitud inválida.',
  },
  {
    pattern: /^alertThresholdPercent must be an integer between \d+ and \d+$/,
    message: 'El umbral de alerta debe ser un número entero entre 1 y 100.',
  },
];

const SCOPED_FUND_INSUFFICIENT_MESSAGES: Record<string, string> = {
  'Insufficient balance in fund':
    'El fondo seleccionado no tiene saldo suficiente para esta operación.',
};

type ApiErrorDomain = 'recurring' | 'cards' | 'budgets' | 'goals';

function translateKnownDomainMessage(
  message: string,
  domain?: ApiErrorDomain,
): string | null {
  const trimmed = message.trim();
  if (domain === 'recurring' || domain === 'cards') {
    const scoped = SCOPED_FUND_INSUFFICIENT_MESSAGES[trimmed];
    if (scoped) {
      return scoped;
    }
  }
  const exact = EXACT_DOMAIN_ERROR_MESSAGES[trimmed];
  if (exact) {
    return exact;
  }

  for (const entry of PATTERN_DOMAIN_ERROR_MESSAGES) {
    if (entry.pattern.test(trimmed)) {
      return entry.message;
    }
  }

  return null;
}

function isSafeBusinessMessage(message: string): boolean {
  const trimmed = message.trim();
  if (trimmed.length === 0) {
    return false;
  }
  // Evitar exponer stacktraces o errores internos multi-línea en la UI
  if (trimmed.includes('\n') || /\bat\s+\S+\s*\(/.test(trimmed)) {
    return false;
  }
  return true;
}

/**
 * Traduce errores HTTP (`ApiError`) o desconocidos a mensajes claros y accionables en español.
 */
export function getApiErrorMessage(
  error: unknown,
  fallback: string = DEFAULT_FALLBACK_MESSAGE,
  options?: { domain?: ApiErrorDomain },
): string {
  if (!(error instanceof ApiError)) {
    return fallback;
  }

  if (error.statusCode === 0) {
    return 'No se pudo conectar con el servidor. Verifica tu conexión e inténtalo nuevamente.';
  }

  if (error.statusCode === 401) {
    return 'Tu sesión ha expirado. Inicia sesión nuevamente.';
  }

  if (error.statusCode === 403) {
    if (error.code === 'EMAIL_NOT_VERIFIED') {
      return 'Debes verificar tu correo electrónico antes de continuar.';
    }
    return 'No tienes permisos para realizar esta acción.';
  }

  if (error.statusCode === 404) {
    if (
      (options?.domain === 'budgets' || options?.domain === 'goals') &&
      isSafeBusinessMessage(error.message)
    ) {
      const translated404 = translateKnownDomainMessage(error.message, options.domain);
      if (translated404) {
        return translated404;
      }
    }
    return 'El recurso solicitado no fue encontrado o ya no está disponible.';
  }

  if (error.statusCode === 429) {
    return 'Has realizado demasiadas solicitudes. Espera un momento e inténtalo nuevamente.';
  }

  if (error.statusCode >= 500) {
    return 'El servicio no está disponible temporalmente. Inténtalo nuevamente en unos minutos.';
  }

  if (error.statusCode === 400 || error.statusCode === 409 || error.statusCode === 422) {
    if (isSafeBusinessMessage(error.message)) {
      return translateKnownDomainMessage(error.message, options?.domain) ?? error.message;
    }
    return error.statusCode === 409
      ? 'La operación entró en conflicto con el estado actual del recurso.'
      : 'Los datos enviados no son válidos. Revisa el formulario e inténtalo nuevamente.';
  }

  return isSafeBusinessMessage(error.message) ? error.message : fallback;
}
