import type { Request, Response } from 'express';
import { idParamSchema } from '../schemas/id-param.schema.js';
import { deleteSessionNote } from '../services/session-note.service.js';

// O Express 5 encaminha a rejeição de handlers async para o middleware de erros,
// por isso o ZodError e os erros do service não precisam de try/catch aqui.
export async function handleDeleteSessionNote(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);

  await deleteSessionNote(id);

  res.status(204).send();
}
