import type { Request, Response } from 'express';
import { campaignIdParamSchema } from '../schemas/campaign-id-param.schema.js';
import { createEncounter } from '../services/encounter.service.js';
import { createEncounterSchema } from './encounter.schema.js';

// O Express 5 encaminha a rejeição de handlers async para o middleware de erros,
// por isso o ZodError e os erros do service não precisam de try/catch aqui.
export async function handleCreateEncounter(req: Request, res: Response): Promise<void> {
  const { id: campaignId } = campaignIdParamSchema.parse(req.params);
  // Sem corpo, o Express 5 deixa `req.body` indefinido; o objeto vazio faz o Zod apontar cada campo faltante.
  const encounterInput = createEncounterSchema.parse(req.body ?? {});

  const createdEncounter = await createEncounter(campaignId, encounterInput);

  res.status(201).json(createdEncounter);
}
