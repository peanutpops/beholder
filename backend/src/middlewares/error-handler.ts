import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { ActiveEncounterConflictError } from '../errors/active-encounter-conflict-error.js';
import { InvalidCombatantError } from '../errors/invalid-combatant-error.js';
import { NotFoundError } from '../errors/not-found-error.js';

interface ValidationErrorDetail {
  field: string;
  message: string;
}

function toValidationDetails(error: ZodError): ValidationErrorDetail[] {
  return error.issues.map((issue) => ({
    field: issue.path.join('.') || 'id',
    message: issue.message,
  }));
}

// O express.json() marca seus erros com `type`: JSON malformado e corpo acima do limite (100 kB)
// são erros do cliente, não do servidor, e o contrato só prevê 400 VALIDATION_ERROR para eles.
const bodyParserErrorMessages: Record<string, string> = {
  'entity.parse.failed': 'Corpo da requisição não é um JSON válido.',
  'entity.too.large': 'Corpo da requisição excede o tamanho máximo de 100 kB.',
};

function getBodyParserErrorMessage(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('type' in error)) {
    return undefined;
  }
  return typeof error.type === 'string' ? bodyParserErrorMessages[error.type] : undefined;
}

function sendError(res: Response, status: number, error: object): void {
  res.status(status).json({ error });
}

// O Express só reconhece um middleware de erro pela assinatura de 4 parâmetros,
// por isso este é o único ponto que passa do limite de 3 e declara `_next` sem usá-lo.
// eslint-disable-next-line max-params
export function handleError(
  error: unknown,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction,
): void {
  if (error instanceof ZodError) {
    const details = toValidationDetails(error);
    sendError(res, 400, { code: 'VALIDATION_ERROR', message: 'Dados inválidos.', details });
    return;
  }
  if (error instanceof InvalidCombatantError) {
    sendError(res, 400, {
      code: 'VALIDATION_ERROR',
      message: error.message,
      details: error.details,
    });
    return;
  }
  if (error instanceof NotFoundError) {
    sendError(res, 404, { code: 'NOT_FOUND', message: error.message });
    return;
  }
  if (error instanceof ActiveEncounterConflictError) {
    sendError(res, 409, { code: 'ACTIVE_ENCOUNTER_CONFLICT', message: error.message });
    return;
  }
  const bodyParserErrorMessage = getBodyParserErrorMessage(error);
  if (bodyParserErrorMessage) {
    sendError(res, 400, { code: 'VALIDATION_ERROR', message: bodyParserErrorMessage });
    return;
  }
  console.error(`[${req.method} ${req.originalUrl}] Erro inesperado:`, error);
  sendError(res, 500, { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' });
}
