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
    'Falta la clave de idempotencia requerida para procesar el pago.',
  'Cannot skip occurrence of an archived recurring rule':
    'No puedes omitir una ocurrencia de una regla recurrente archivada.',
  'Cannot unskip occurrence of an archived recurring rule':
    'No puedes restaurar una ocurrencia de una regla recurrente archivada.',
  'endDate must be greater than or equal to startDate':
    'La fecha de fin debe ser igual o posterior a la fecha de inicio.',
  'fromDate must be less than or equal to toDate':
    'La fecha inicial debe ser menor o igual a la fecha final.',
  'At least one updatable field must be provided':
    'Debes modificar al menos un campo para actualizar la regla.',
  'kind must be INCOME or EXPENSE': 'El tipo debe ser Ingreso o Gasto.',
  'currency must be PEN or USD': 'La moneda debe ser PEN o USD.',
  'frequency must be WEEKLY, BIWEEKLY, MONTHLY or YEARLY':
    'La frecuencia debe ser Semanal, Quincenal, Mensual o Anual.',
  'status must be PENDING, PAID or SKIPPED':
    'El estado de la ocurrencia debe ser Pendiente, Pagada u Omitida.',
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
];

const RECURRING_SCOPED_ERROR_MESSAGES: Record<string, string> = {
  'Insufficient balance in fund':
    'El fondo seleccionado no tiene saldo suficiente para esta operación.',
};

function translateKnownDomainMessage(
  message: string,
  domain?: 'recurring',
): string | null {
  const trimmed = message.trim();
  if (domain === 'recurring') {
    const scoped = RECURRING_SCOPED_ERROR_MESSAGES[trimmed];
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
  options?: { domain?: 'recurring' },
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
