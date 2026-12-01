import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { CampaignNotFoundError } from '../services/campaign.service.js';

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
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos.',
        details: error.issues.map((issue) => ({
          field: issue.path.join('.') || 'id',
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (error instanceof CampaignNotFoundError) {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: error.message,
      },
    });
    return;
  }

  console.error(`[${req.method} ${req.originalUrl}] Erro inesperado:`, error);
  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' },
  });
}
