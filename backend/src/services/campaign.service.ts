import {
  deleteCampaignById,
  findAllCampaigns,
  findCampaignById,
  type CampaignSummary,
} from '../repositories/campaign.repository.js';

export class CampaignNotFoundError extends Error {
  constructor() {
    super('Campanha não encontrada.');
    this.name = 'CampaignNotFoundError';
  }
}

export async function listCampaigns(): Promise<CampaignSummary[]> {
  return findAllCampaigns();
}

export async function deleteCampaign(id: string): Promise<void> {
  const existingCampaign = await findCampaignById(id);
  if (!existingCampaign) {
    throw new CampaignNotFoundError();
  }

  await deleteCampaignById(id);
}
