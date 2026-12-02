import type { Prisma } from '@prisma/client';
import { prisma } from './prisma-client.js';

// Estatísticas anuláveis porque PJs (`type = 'pc'`) só exigem nome e iniciativa (HU04).
// `actions` é jsonb: o formato de cada ação é validado na escrita (contrato, seção 6), não na leitura.
export interface Combatant {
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

// Formato do encontro na resposta dos POST de encontro e no GET /campaigns/:id (contrato, seção 5).
export interface Encounter {
  id: string;
  name: string;
  round: number;
  turnIndex: number;
  isActive: boolean;
  combatants: Combatant[];
}

export type NewCombatant = Omit<Combatant, 'id'>;

export interface NewEncounter {
  name: string;
  // A ordem desta lista vira a coluna `position` (ordem do rastreador).
  combatants: NewCombatant[];
}

export const combatantSelect = {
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

export const encounterSelect = {
  id: true,
  name: true,
  round: true,
  turnIndex: true,
  isActive: true,
  // `turnIndex` aponta para uma posição desta lista, então a ordem tem de ser a de `position`.
  combatants: { select: combatantSelect, orderBy: { position: 'asc' } },
} as const;

// `round`, `turnIndex` e `isActive` ficam com os padrões do schema (1, 0 e false).
// O create aninhado grava o encontro e os combatentes em uma única transação.
export async function insertEncounter(
  campaignId: string,
  encounterInput: NewEncounter,
): Promise<Encounter> {
  return prisma.encounter.create({
    data: {
      campaignId,
      name: encounterInput.name,
      combatants: {
        create: encounterInput.combatants.map((combatant, position) => ({
          ...combatant,
          actions: combatant.actions as Prisma.InputJsonValue,
          position,
        })),
      },
    },
    select: encounterSelect,
  });
}
