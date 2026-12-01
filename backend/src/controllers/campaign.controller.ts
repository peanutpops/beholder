import type { Request, Response } from 'express';
import { listCampaigns } from '../services/campaign.service.js';

export async function handleListCampaigns(_req: Request, res: Response): Promise<void> {
  const campaigns = await listCampaigns();
  res.status(200).json(campaigns);
}
