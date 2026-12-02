import type { Prisma } from '@prisma/client';
import { prisma } from './prisma-client.js';

export interface MonsterActionInput {
  name: string;
  attackBonus?: number;
  damageFormula?: string;
  description?: string;
}

export interface MonsterInput {
  name: string;
  ac: number;
  maxHp: number;
  speed: string;
  initiativeBonus: number;
  actions: MonsterActionInput[];
}

// `actions` é jsonb: o formato de cada ação é validado na escrita (contrato, seção 6), não na leitura.
export interface Monster {
  id: string;
  name: string;
  ac: number;
  maxHp: number;
  speed: string;
  initiativeBonus: number;
  actions: unknown;
}

export async function insertMonster(
  campaignId: string,
  monsterInput: MonsterInput,
): Promise<Monster> {
  return prisma.monster.create({
    data: {
      campaignId,
      name: monsterInput.name,
      ac: monsterInput.ac,
      maxHp: monsterInput.maxHp,
      speed: monsterInput.speed,
      initiativeBonus: monsterInput.initiativeBonus,
      actions: monsterInput.actions as unknown as Prisma.InputJsonValue,
    },
    select: {
      id: true,
      name: true,
      ac: true,
      maxHp: true,
      speed: true,
      initiativeBonus: true,
      actions: true,
    },
  });
}

export async function updateMonsterById(
  id: string,
  monsterInput: MonsterInput,
): Promise<Monster | null> {
  const existingMonster = await prisma.monster.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existingMonster) {
    return null;
  }

  // ADR-003: atualiza apenas o molde em `monsters`, preservando os snapshots em `combatants`.
  return prisma.monster.update({
    where: { id },
    data: {
      name: monsterInput.name,
      ac: monsterInput.ac,
      maxHp: monsterInput.maxHp,
      speed: monsterInput.speed,
      initiativeBonus: monsterInput.initiativeBonus,
      actions: monsterInput.actions as unknown as Prisma.InputJsonValue,
    },
    select: {
      id: true,
      name: true,
      ac: true,
      maxHp: true,
      speed: true,
      initiativeBonus: true,
      actions: true,
    },
  });
}

// O filtro por `campaignId` faz um molde de outra campanha ficar de fora do resultado (isolamento, ADR-007).
export async function findCampaignMonstersByIds(
  campaignId: string,
  monsterIds: string[],
): Promise<Monster[]> {
  return prisma.monster.findMany({
    where: { campaignId, id: { in: monsterIds } },
    select: {
      id: true,
      name: true,
      ac: true,
      maxHp: true,
      speed: true,
      initiativeBonus: true,
      actions: true,
    },
  });
}

export async function findMonsterById(id: string): Promise<{ id: string } | null> {
  return prisma.monster.findUnique({
    where: { id },
    select: { id: true },
  });
}

export async function deleteMonsterById(id: string): Promise<void> {
  // ADR-003: o relacionamento `combatants.template_id` usa ON DELETE SET NULL no banco,
  // preservando os snapshots de combate já criados em encontros.
  await prisma.monster.delete({
    where: { id },
  });
}
