import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  createCampaign,
  deleteCampaign,
  getCampaignDetails,
  listCampaigns,
} from '../services/campaign.service.js';
import { createCampaignSchema } from './campaign.schema.js';

const campaignIdParamsSchema = z.object({
  id: z.string().uuid('ID da campanha inválido.'),
});

export async function handleListCampaigns(_req: Request, res: Response): Promise<void> {
  const campaigns = await listCampaigns();
  res.status(200).json(campaigns);
}

export async function handleCreateCampaign(req: Request, res: Response): Promise<void> {
  // Sem corpo, o Express 5 deixa `req.body` indefinido; o objeto vazio faz o Zod apontar cada campo faltante.
  const campaignInput = createCampaignSchema.parse(req.body ?? {});
  const campaign = await createCampaign(campaignInput);
  res.status(201).json(campaign);
}

export async function handleGetCampaign(req: Request, res: Response): Promise<void> {
  const { id } = campaignIdParamsSchema.parse(req.params);
  const campaignDetails = await getCampaignDetails(id);
  res.status(200).json(campaignDetails);
}

export async function handleDeleteCampaign(req: Request, res: Response): Promise<void> {
  const { id } = campaignIdParamsSchema.parse(req.params);
  await deleteCampaign(id);
  res.status(204).send();
}
