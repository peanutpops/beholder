import { prisma } from './prisma-client.js';

export interface CampaignSummary {
  id: string;
  name: string;
  system: string;
  updatedAt: Date;
}

export async function findAllCampaigns(): Promise<CampaignSummary[]> {
  return prisma.campaign.findMany({
    select: { id: true, name: true, system: true, updatedAt: true },
    orderBy: { updatedAt: 'desc' },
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
