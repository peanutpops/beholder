import type { Request, Response } from 'express';
import { z } from 'zod';
import { deleteCampaign, listCampaigns } from '../services/campaign.service.js';

const campaignIdParamsSchema = z.object({
  id: z.string().uuid('ID da campanha inválido.'),
});

export async function handleListCampaigns(_req: Request, res: Response): Promise<void> {
  const campaigns = await listCampaigns();
  res.status(200).json(campaigns);
}

export async function handleDeleteCampaign(req: Request, res: Response): Promise<void> {
  const { id } = campaignIdParamsSchema.parse(req.params);
  await deleteCampaign(id);
  res.status(204).send();
}
