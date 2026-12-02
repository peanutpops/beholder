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

// `actions` é jsonb: o formato de cada ação é validado na escrita (contrato, seção 6), não na leitura.
export interface MonsterDetails {
  id: string;
  name: string;
  ac: number;
  maxHp: number;
  speed: string;
  initiativeBonus: number;
  actions: unknown;
}

// Estatísticas anuláveis porque PJs (`type = 'pc'`) só exigem nome e iniciativa (HU04).
export interface CombatantDetails {
  id: string;
  type: string;
  templateId: string | null;
  name: string;
  initiative: number | null;
  initiativeBonus: number | null;
  ac: number | null;
  maxHp: number | null;
  currentHp: number | null;
  tempHp: number;
  speed: string | null;
  conditions: string[];
  actions: unknown;
}

export interface EncounterDetails {
  id: string;
  name: string;
  round: number;
  turnIndex: number;
  isActive: boolean;
  combatants: CombatantDetails[];
}

export interface CampaignDetails {
  id: string;
  name: string;
  system: string;
  notes: NoteDetails[];
  monsters: MonsterDetails[];
  encounters: EncounterDetails[];
}

const combatantDetailsSelect = {
  id: true,
  type: true,
  templateId: true,
  name: true,
  initiative: true,
  initiativeBonus: true,
  ac: true,
  maxHp: true,
  currentHp: true,
  tempHp: true,
  speed: true,
  conditions: true,
  actions: true,
} as const;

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
        select: {
          id: true,
          name: true,
          round: true,
          turnIndex: true,
          isActive: true,
          // `turnIndex` aponta para uma posição desta lista, então a ordem tem de ser a de `position`.
          combatants: { select: combatantDetailsSelect, orderBy: { position: 'asc' } },
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  });
}
