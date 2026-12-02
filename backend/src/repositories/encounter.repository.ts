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
