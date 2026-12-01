import { findAllCampaigns, type CampaignSummary } from '../repositories/campaign.repository.js';

export async function listCampaigns(): Promise<CampaignSummary[]> {
  return findAllCampaigns();
}
