import { encounterSelect, type Encounter } from './encounter.repository.js';
import type { Monster } from './monster.repository.js';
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

export interface NoteDetails {
  id: string;
  title: string;
  content: string;
  createdAt: Date;
}

export interface CampaignDetails {
  id: string;
  name: string;
  system: string;
  notes: NoteDetails[];
  // Mesmo formato da resposta do POST /campaigns/:id/monsters (contrato, seção 2).
  monsters: Monster[];
  // Mesmo formato da resposta do POST /campaigns/:id/encounters (contrato, seção 5).
  encounters: Encounter[];
}

// Carga agregada (ADR-002): uma só chamada ao Prisma traz a árvore inteira da campanha.
export async function findCampaignDetailsById(id: string): Promise<CampaignDetails | null> {
  return prisma.campaign.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      system: true,
      notes: {
        select: { id: true, title: true, content: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      },
      monsters: {
        select: {
          id: true,
          name: true,
          ac: true,
          maxHp: true,
          speed: true,
          initiativeBonus: true,
          actions: true,
        },
        orderBy: { name: 'asc' },
      },
      encounters: {
        select: encounterSelect,
        orderBy: { createdAt: 'asc' },
      },
    },
  });
}
