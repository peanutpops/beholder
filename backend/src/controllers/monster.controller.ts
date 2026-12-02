import type { Request, Response } from 'express';
import { campaignIdParamSchema } from '../schemas/campaign-id-param.schema.js';
import { monsterIdParamSchema } from '../schemas/monster-id-param.schema.js';
import { createMonster, deleteMonster, updateMonster } from '../services/monster.service.js';
import { upsertMonsterSchema } from './monster.schema.js';

// O Express 5 encaminha a rejeição de handlers async para o middleware de erros,
// por isso o ZodError e os erros do service não precisam de try/catch aqui.
export async function handleCreateMonster(req: Request, res: Response): Promise<void> {
  const { id: campaignId } = campaignIdParamSchema.parse(req.params);
  // Sem corpo, o Express 5 deixa `req.body` indefinido; o objeto vazio faz o Zod apontar cada campo faltante.
  const monsterInput = upsertMonsterSchema.parse(req.body ?? {});

  const createdMonster = await createMonster(campaignId, monsterInput);

  res.status(201).json(createdMonster);
}

export async function handleUpdateMonster(req: Request, res: Response): Promise<void> {
  const { id } = monsterIdParamSchema.parse(req.params);
  // Sem corpo, o Express 5 deixa `req.body` indefinido; o objeto vazio faz o Zod apontar cada campo faltante.
  const monsterInput = upsertMonsterSchema.parse(req.body ?? {});

  const updatedMonster = await updateMonster(id, monsterInput);

  res.status(200).json(updatedMonster);
}

export async function handleDeleteMonster(req: Request, res: Response): Promise<void> {
  const { id } = monsterIdParamSchema.parse(req.params);

  await deleteMonster(id);

  res.status(204).send();
}
