import { prisma } from './prisma-client.js';

export interface CampaignSummary {
  id: string;
  name: string;
  system: string;
  updatedAt: Date;
}

export interface NewCampaign {
  name: string;
  system: string;
}

export interface CreatedCampaign {
  id: string;
  name: string;
  system: string;
}

export async function findAllCampaigns(): Promise<CampaignSummary[]> {
  return prisma.campaign.findMany({
    select: { id: true, name: true, system: true, updatedAt: true },
    orderBy: { updatedAt: 'desc' },
  });
}

export async function insertCampaign(campaignInput: NewCampaign): Promise<CreatedCampaign> {
  return prisma.campaign.create({
    data: { name: campaignInput.name, system: campaignInput.system },
    select: { id: true, name: true, system: true },
  });
}

export async function findCampaignById(id: string): Promise<{ id: string } | null> {
  return prisma.campaign.findUnique({
    where: { id },
    select: { id: true },
  });
}

export async function deleteCampaignById(id: string): Promise<void> {
  await prisma.campaign.delete({
    where: { id },
  });
}
