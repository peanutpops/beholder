import { ActiveEncounterConflictError } from '../errors/active-encounter-conflict-error.js';
import { CampaignNotFoundError } from '../errors/campaign-not-found-error.js';
import { EncounterNotFoundError } from '../errors/encounter-not-found-error.js';
import {
  InvalidCombatantError,
  type InvalidCombatantDetail,
} from '../errors/invalid-combatant-error.js';
import { MonsterNotFoundError } from '../errors/monster-not-found-error.js';
import { findCampaignById, type EncounterDetails } from '../repositories/campaign.repository.js';
import {
  deleteEncounterById,
  findEncounterById,
  findEncounterCombatantNames,
  findEncounterCombatantTypes,
  findOtherActiveEncounter,
  insertEncounter,
  insertEncounterCombatants,
  syncEncounter,
  type EncounterSyncInput,
  type NewCombatant,
  type SyncCombatant,
} from '../repositories/encounter.repository.js';
import { findCampaignMonstersByIds, type Monster } from '../repositories/monster.repository.js';

export interface MonsterSelection {
  monsterId: string;
  quantity: number;
}

export interface CreateEncounterInput {
  name: string;
  monsters: MonsterSelection[];
}

// ADR-003 (Snapshot): a instância guarda a própria cópia das estatísticas do molde,
// então editar ou apagar o molde depois não altera o encontro.
function snapshotMonster(monster: Monster, combatantName: string): NewCombatant {
  return {
    type: 'monster',
    templateId: monster.id,
    name: combatantName,
    // A iniciativa é rolada no cliente ao iniciar o combate (ADR-005, HU04).
    initiative: null,
    initiativeBonus: monster.initiativeBonus,
    ac: monster.ac,
    maxHp: monster.maxHp,
    currentHp: monster.maxHp,
    tempHp: 0,
    speed: monster.speed,
    conditions: [],
    actions: monster.actions,
  };
}

// Numeração por nome (HU03B: "Goblin 1", "Goblin 2"...), para não repetir nomes no rastreador.
// `instanceCountByName` traz o último número já usado por nome quando o encontro já tem instâncias.
function buildMonsterCombatants(
  selections: MonsterSelection[],
  monstersById: Map<string, Monster>,
  instanceCountByName = new Map<string, number>(),
): NewCombatant[] {
  return selections.flatMap(({ monsterId, quantity }) => {
    const monster = monstersById.get(monsterId);
    if (!monster) {
      throw new MonsterNotFoundError();
    }

    return Array.from({ length: quantity }, () => {
      const instanceNumber = (instanceCountByName.get(monster.name) ?? 0) + 1;
      instanceCountByName.set(monster.name, instanceNumber);
      return snapshotMonster(monster, `${monster.name} ${instanceNumber}`);
    });
  });
}

export async function createEncounter(
  campaignId: string,
  encounterInput: CreateEncounterInput,
): Promise<EncounterDetails> {
  const existingCampaign = await findCampaignById(campaignId);
  if (!existingCampaign) {
    throw new CampaignNotFoundError();
  }

  // Só voltam moldes desta campanha (isolamento, ADR-007): um monsterId de outra campanha vira 404.
  const monsterIds = encounterInput.monsters.map(({ monsterId }) => monsterId);
  const monsters = await findCampaignMonstersByIds(campaignId, monsterIds);
  const monstersById = new Map(monsters.map((monster) => [monster.id, monster]));

  const combatants = buildMonsterCombatants(encounterInput.monsters, monstersById);
  return insertEncounter(campaignId, { name: encounterInput.name, combatants });
}

// Maior N entre os combatentes chamados "<nome> N". Usa o maior, e não a contagem, para não repetir
// nome quando uma instância do meio foi removida (ex.: só sobrou "Goblin 2" → a próxima é "Goblin 3").
export function findLastInstanceNumber(combatantNames: string[], monsterName: string): number {
  const prefix = `${monsterName} `;
  return combatantNames.reduce((lastNumber, combatantName) => {
    const suffix = combatantName.slice(prefix.length);
    const isInstanceName = combatantName.startsWith(prefix) && /^\d+$/.test(suffix);
    return isInstanceName ? Math.max(lastNumber, Number(suffix)) : lastNumber;
  }, 0);
}

export async function addMonstersToEncounter(
  encounterId: string,
  monsterSelection: MonsterSelection,
): Promise<EncounterDetails> {
  const existingEncounter = await findEncounterCombatantNames(encounterId);
  if (!existingEncounter) {
    throw new EncounterNotFoundError();
  }

  // Só voltam moldes da campanha do encontro (isolamento, ADR-007): de outra campanha vira 404.
  const monsters = await findCampaignMonstersByIds(existingEncounter.campaignId, [
    monsterSelection.monsterId,
  ]);
  const combatantNames = existingEncounter.combatants.map(({ name }) => name);
  const lastNumberByName = new Map(
    monsters.map((monster) => [monster.name, findLastInstanceNumber(combatantNames, monster.name)]),
  );
  const monstersById = new Map(monsters.map((monster) => [monster.id, monster]));

  const combatants = buildMonsterCombatants([monsterSelection], monstersById, lastNumberByName);
  // As posições são sempre 0..n-1 (o PUT regrava a ordem da lista), então as novas começam em n.
  return insertEncounterCombatants(encounterId, {
    firstPosition: combatantNames.length,
    combatants,
  });
}

export async function deleteEncounter(id: string): Promise<void> {
  const existingEncounter = await findEncounterById(id);
  if (!existingEncounter) {
    throw new EncounterNotFoundError();
  }

  await deleteEncounterById(id);
}

// Monstros só nascem pelos POST (snapshot, ADR-003): todo `id` enviado tem de ser de um combatente
// deste encontro e do mesmo tipo, senão o PUT viraria um jeito de criar monstro ou de trocar PJ por
// monstro. Um `id` repetido também é recusado, porque a mesma linha não pode ocupar duas posições.
export function findInvalidCombatantIds(
  combatants: SyncCombatant[],
  existingCombatants: { id: string; type: string }[],
): InvalidCombatantDetail[] {
  const existingTypeById = new Map(existingCombatants.map(({ id, type }) => [id, type]));
  const seenIds = new Set<string>();

  return combatants.flatMap(({ id, type }, index) => {
    if (id === undefined) {
      return [];
    }
    const isValid = existingTypeById.get(id) === type && !seenIds.has(id);
    seenIds.add(id);
    return isValid
      ? []
      : [{ field: `combatants.${index}.id`, message: 'Combatente não encontrado neste encontro.' }];
  });
}

export async function updateEncounter(
  encounterId: string,
  encounterInput: EncounterSyncInput,
): Promise<EncounterDetails> {
  const existingEncounter = await findEncounterCombatantTypes(encounterId);
  if (!existingEncounter) {
    throw new EncounterNotFoundError();
  }

  const invalidCombatants = findInvalidCombatantIds(
    encounterInput.combatants,
    existingEncounter.combatants,
  );
  if (invalidCombatants.length > 0) {
    throw new InvalidCombatantError(invalidCombatants);
  }

  if (encounterInput.isActive) {
    const otherActiveEncounter = await findOtherActiveEncounter(
      existingEncounter.campaignId,
      encounterId,
    );
    if (otherActiveEncounter) {
      throw new ActiveEncounterConflictError();
    }
  }

  return syncEncounter(encounterId, encounterInput);
}
