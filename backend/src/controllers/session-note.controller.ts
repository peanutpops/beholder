import type { Request, Response } from 'express';
import { campaignIdParamSchema } from '../schemas/campaign-id-param.schema.js';
import { sessionNoteIdParamSchema } from '../schemas/session-note-id-param.schema.js';
import {
  createSessionNote,
  deleteSessionNote,
  updateSessionNote,
} from '../services/session-note.service.js';
import { upsertSessionNoteSchema } from './session-note.schema.js';

// O Express 5 encaminha a rejeição de handlers async para o middleware de erros,
// por isso o ZodError e os erros do service não precisam de try/catch aqui.
export async function handleCreateSessionNote(req: Request, res: Response): Promise<void> {
  const { id: campaignId } = campaignIdParamSchema.parse(req.params);
  // Sem corpo, o Express 5 deixa `req.body` indefinido; o objeto vazio faz o Zod apontar cada campo faltante.
  const noteInput = upsertSessionNoteSchema.parse(req.body ?? {});

  const createdNote = await createSessionNote(campaignId, noteInput);

  res.status(201).json(createdNote);
}

export async function handleUpdateSessionNote(req: Request, res: Response): Promise<void> {
  const { id } = sessionNoteIdParamSchema.parse(req.params);
  // Sem corpo, o Express 5 deixa `req.body` indefinido; o objeto vazio faz o Zod apontar cada campo faltante.
  const noteInput = upsertSessionNoteSchema.parse(req.body ?? {});

  const updatedNote = await updateSessionNote(id, noteInput);

  res.status(200).json(updatedNote);
}

export async function handleDeleteSessionNote(req: Request, res: Response): Promise<void> {
  const { id } = sessionNoteIdParamSchema.parse(req.params);

  await deleteSessionNote(id);

  res.status(204).send();
}
