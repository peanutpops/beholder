import type { Request, Response } from 'express';
import { campaignIdParamSchema } from '../schemas/campaign-id-param.schema.js';
import { encounterIdParamSchema } from '../schemas/encounter-id-param.schema.js';
import {
  addMonstersToEncounter,
  createEncounter,
  deleteEncounter,
  updateEncounter,
} from '../services/encounter.service.js';
import {
  addEncounterMonstersSchema,
  createEncounterSchema,
  updateEncounterSchema,
} from './encounter.schema.js';

// O Express 5 encaminha a rejeição de handlers async para o middleware de erros,
// por isso o ZodError e os erros do service não precisam de try/catch aqui.
export async function handleCreateEncounter(req: Request, res: Response): Promise<void> {
  const { id: campaignId } = campaignIdParamSchema.parse(req.params);
  // Sem corpo, o Express 5 deixa `req.body` indefinido; o objeto vazio faz o Zod apontar cada campo faltante.
  const encounterInput = createEncounterSchema.parse(req.body ?? {});

  const createdEncounter = await createEncounter(campaignId, encounterInput);

  res.status(201).json(createdEncounter);
}

export async function handleAddEncounterMonsters(req: Request, res: Response): Promise<void> {
  const { id: encounterId } = encounterIdParamSchema.parse(req.params);
  const monsterSelection = addEncounterMonstersSchema.parse(req.body ?? {});

  const updatedEncounter = await addMonstersToEncounter(encounterId, monsterSelection);

  res.status(201).json(updatedEncounter);
}

export async function handleDeleteEncounter(req: Request, res: Response): Promise<void> {
  const { id } = encounterIdParamSchema.parse(req.params);

  await deleteEncounter(id);

  res.status(204).send();
}

// ADR-004: o cliente envia o encontro inteiro; a resposta é o encontro como ficou no banco.
export async function handleUpdateEncounter(req: Request, res: Response): Promise<void> {
  const { id } = encounterIdParamSchema.parse(req.params);
  const encounterInput = updateEncounterSchema.parse(req.body ?? {});

  const updatedEncounter = await updateEncounter(id, encounterInput);

  res.status(200).json(updatedEncounter);
}
