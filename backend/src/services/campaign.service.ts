import { NotFoundError } from '../errors/not-found-error.js';
import {
  deleteCampaignById,
  findAllCampaigns,
  findCampaignById,
  insertCampaign,
  type CampaignSummary,
  type CreatedCampaign,
  type NewCampaign,
} from '../repositories/campaign.repository.js';

export class CampaignNotFoundError extends NotFoundError {
  constructor() {
    super('Campanha não encontrada.');
  }
}

export async function listCampaigns(): Promise<CampaignSummary[]> {
  return findAllCampaigns();
}

export async function createCampaign(campaignInput: NewCampaign): Promise<CreatedCampaign> {
  return insertCampaign(campaignInput);
}

export async function deleteCampaign(id: string): Promise<void> {
  const existingCampaign = await findCampaignById(id);
  if (!existingCampaign) {
    throw new CampaignNotFoundError();
  }

  await deleteCampaignById(id);
}
