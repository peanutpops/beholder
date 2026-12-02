import type { Prisma } from '@prisma/client';
import {
  combatantDetailsSelect,
  type CombatantDetails,
  type EncounterDetails,
} from './campaign.repository.js';
import { prisma } from './prisma-client.js';

export type NewCombatant = Omit<CombatantDetails, 'id'>;

// `round`, `turnIndex` e `isActive` ficam com os padrões do schema (1, 0 e false).
// O create aninhado grava o encontro e os combatentes em uma única transação.
export async function insertEncounter(
  campaignId: string,
  encounterInput: { name: string; combatants: NewCombatant[] },
): Promise<EncounterDetails> {
  return prisma.encounter.create({
    data: {
      campaignId,
      name: encounterInput.name,
      combatants: {
        // A ordem da lista vira a coluna `position` (ordem do rastreador).
        create: encounterInput.combatants.map((combatant, position) => ({
          ...combatant,
          actions: combatant.actions as Prisma.InputJsonValue,
          position,
        })),
      },
    },
    select: {
      id: true,
      name: true,
      round: true,
      turnIndex: true,
      isActive: true,
      combatants: { select: combatantDetailsSelect, orderBy: { position: 'asc' } },
    },
  });
}

export interface EncounterCombatantNames {
  campaignId: string;
  combatants: { name: string }[];
}

export async function findEncounterCombatantNames(
  id: string,
): Promise<EncounterCombatantNames | null> {
  return prisma.encounter.findUnique({
    where: { id },
    select: { campaignId: true, combatants: { select: { name: true } } },
  });
}

// O create aninhado dentro do update grava todos os combatentes novos em uma única transação
// e devolve o encontro inteiro, que é a resposta do POST /encounters/:id/monsters.
export async function insertEncounterCombatants(
  encounterId: string,
  combatantsInput: { firstPosition: number; combatants: NewCombatant[] },
): Promise<EncounterDetails> {
  return prisma.encounter.update({
    where: { id: encounterId },
    data: {
      combatants: {
        create: combatantsInput.combatants.map((combatant, index) => ({
          ...combatant,
          actions: combatant.actions as Prisma.InputJsonValue,
          position: combatantsInput.firstPosition + index,
        })),
      },
    },
    select: {
      id: true,
      name: true,
      round: true,
      turnIndex: true,
      isActive: true,
      combatants: { select: combatantDetailsSelect, orderBy: { position: 'asc' } },
    },
  });
}

export async function findEncounterById(id: string): Promise<{ id: string } | null> {
  return prisma.encounter.findUnique({
    where: { id },
    select: { id: true },
  });
}

export async function deleteEncounterById(id: string): Promise<void> {
  // Os combatentes do encontro saem junto: `combatants.encounter_id` usa ON DELETE CASCADE no banco.
  await prisma.encounter.delete({
    where: { id },
  });
}

export interface EncounterCombatantTypes {
  campaignId: string;
  combatants: { id: string; type: string }[];
}

export async function findEncounterCombatantTypes(
  id: string,
): Promise<EncounterCombatantTypes | null> {
  return prisma.encounter.findUnique({
    where: { id },
    select: { campaignId: true, combatants: { select: { id: true, type: true } } },
  });
}

export async function findOtherActiveEncounter(
  campaignId: string,
  encounterId: string,
): Promise<{ id: string } | null> {
  return prisma.encounter.findFirst({
    where: { campaignId, isActive: true, id: { not: encounterId } },
    select: { id: true },
  });
}

// `id` ausente só acontece em PJ novo (o service já recusou monstro sem `id`).
export type SyncCombatant = Omit<CombatantDetails, 'id' | 'templateId'> & { id?: string };

export interface EncounterSyncInput {
  name: string;
  round: number;
  turnIndex: number;
  isActive: boolean;
  combatants: SyncCombatant[];
}

// ADR-004: tudo em uma única transação. Primeiro apaga quem saiu da lista; depois atualiza quem tem
// `id`, cria os PJs sem `id` e grava a ordem da lista em `position`. O `deleteMany` fica separado e
// antes porque o Prisma não garante a ordem das escritas aninhadas, e ele apagaria os PJs recém-criados.
// Se outro encontro da campanha for ativado entre a checagem do service e esta gravação, o índice
// único parcial do banco a recusa e a transação inteira é desfeita.
export async function syncEncounter(
  encounterId: string,
  encounterInput: EncounterSyncInput,
): Promise<EncounterDetails> {
  const combatantsData = encounterInput.combatants.map(({ id, ...combatant }, position) => ({
    id,
    data: { ...combatant, actions: combatant.actions as Prisma.InputJsonValue, position },
  }));
  const keptIds = combatantsData.flatMap(({ id }) => (id ? [id] : []));

  const [, updatedEncounter] = await prisma.$transaction([
    prisma.combatant.deleteMany({ where: { encounterId, id: { notIn: keptIds } } }),
    prisma.encounter.update({
      where: { id: encounterId },
      data: {
        name: encounterInput.name,
        round: encounterInput.round,
        turnIndex: encounterInput.turnIndex,
        isActive: encounterInput.isActive,
        combatants: {
          update: combatantsData.flatMap(({ id, data }) => (id ? [{ where: { id }, data }] : [])),
          create: combatantsData.flatMap(({ id, data }) => (id ? [] : [data])),
        },
      },
      select: {
        id: true,
        name: true,
        round: true,
        turnIndex: true,
        isActive: true,
        combatants: { select: combatantDetailsSelect, orderBy: { position: 'asc' } },
      },
    }),
  ]);
  return updatedEncounter;
}
